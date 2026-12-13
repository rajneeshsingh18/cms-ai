import type { Phone } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { deleteLaptopAction, fillLaptopWithAiAction, saveLaptopAction } from '@/app/(admin)/dashboard/laptops/actions';
import {
  LAPTOP_LIST_LIMITS,
  LAPTOP_SPEC_FIELDS,
  LAPTOP_SPEC_GROUP_KEYS,
  blankLaptopExtra,
  blankLaptopVariant,
  countLaptopFill,
  countLaptopFilled,
  emptyLaptopDraft,
  laptopAutoSlug,
  laptopDraftFromRecord,
  laptopDraftToInput,
  laptopErrorSummary,
  laptopFactsToDraftFill,
  laptopFieldLabel,
  isBlankLaptopRow,
  mergeLaptopAiFill,
  previewLaptopPriceFrom,
  previewLaptopScore,
  previewLaptopSpecs,
  previewLaptopVariants,
  remapLaptopErrorPaths,
  type LaptopDraft,
} from '@/app/(admin)/dashboard/laptops/form-model';
import { blankColor, blankLine, blankStore } from '@/app/(admin)/dashboard/phones/form-model';
import { GET as previewRoute } from '@/app/api/phones/preview/route';
import { buildLaptopWriteData, toAdminLaptopRecord } from '@/lib/laptops/admin';
import { LAPTOP_FACTS_SCHEMA, readExtractedLaptopFacts, type ExtractedLaptopFacts } from '@/lib/laptops/ai';
import { laptopInputSchema, laptopSpecsSchema } from '@/lib/laptops/schema';
import { firstErrors } from '@/lib/validation';

/*
 * The laptop manager (ADR-021): the form model, the write helpers, the AI
 * fill's validation, the Server Actions and the shared draft-preview route.
 * The database, Clerk, Next.js request APIs and Gemini are replaced with
 * fakes; everything else is the real code.
 */

const mocks = vi.hoisted(() => {
  class Redirect extends Error {
    readonly url: string;
    constructor(url: string) {
      super(`NEXT_REDIRECT ${url}`);
      this.url = url;
    }
  }
  type Status =
    | { status: 'signed-out' }
    | { status: 'forbidden'; userId: string }
    | { status: 'admin'; session: { userId: string } };
  return {
    Redirect,
    session: { current: { userId: 'user_admin' } as { userId: string } | null },
    status: { current: { status: 'admin', session: { userId: 'user_admin' } } as Status },
    aiConfigured: { current: true },
    phone: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    revalidateLaptopContent: vi.fn(),
    revalidateLaptopAdminViews: vi.fn(),
    extractLaptopFacts: vi.fn(),
    draft: { enable: vi.fn(), disable: vi.fn() },
  };
});

vi.mock('@/lib/auth', () => ({
  getAdminSession: async () => mocks.session.current,
  getAdminStatus: async () => mocks.status.current,
}));
vi.mock('@/lib/prisma', () => ({ prisma: { phone: mocks.phone } }));
vi.mock('@/lib/revalidate', () => ({
  revalidateLaptopContent: mocks.revalidateLaptopContent,
  revalidateLaptopAdminViews: mocks.revalidateLaptopAdminViews,
}));
vi.mock('@/lib/logger', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/gemini', () => ({
  AiNotConfiguredError: class AiNotConfiguredError extends Error {},
  isAiConfigured: () => mocks.aiConfigured.current,
}));
vi.mock('@/lib/laptops/ai', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  extractLaptopFacts: mocks.extractLaptopFacts,
}));
vi.mock('next/headers', () => ({ draftMode: async () => mocks.draft }));
vi.mock('next/navigation', () => ({
  redirect: (url: string): never => {
    throw new mocks.Redirect(url);
  },
}));

const LAPTOP_ID = '4a8b1c2e-9b4d-4e6f-8a1b-2c3d4e5f6a7c';
const NEW_ID = '8d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f4a';
const NOW = new Date('2026-12-10T12:00:00.000Z');
const LOADED_AT = new Date('2026-12-09T08:30:00.123Z');
const SAVED_AT = new Date('2026-12-10T12:00:00.456Z');
const SELECT_SAVED = { id: true, slug: true, published: true, previousSlugs: true, updatedAt: true };

let users = 0;

beforeEach(() => {
  vi.resetAllMocks();
  users += 1;
  mocks.session.current = { userId: `user_${users}` };
  mocks.status.current = { status: 'admin', session: { userId: `user_${users}` } };
  mocks.aiConfigured.current = true;
});

/** A fictional laptop with every section filled, plus a blank row in each list. */
function filledDraft(): LaptopDraft {
  const draft = emptyLaptopDraft();
  return {
    ...draft,
    brand: ' Acme ',
    model: 'AirBook 14',
    tagline: 'Thin and light',
    launchDate: '2026-03-01',
    published: true,
    headline: 'All-day battery',
    specs: {
      ...draft.specs,
      processor: { ...draft.specs.processor, name: 'Acme Core 7', boostGhz: '4.8' },
      graphics: { ...draft.specs.graphics, name: 'Acme Arc' },
      memory: { ...draft.specs.memory, ramUpgradeable: 'no', maxRamGb: '32' },
      display: { ...draft.specs.display, sizeInches: '14', type: 'OLED', refreshRate: '120', touch: 'yes' },
      battery: { ...draft.specs.battery, capacityWh: '75', chargerW: '65' },
      ports: { ...draft.specs.ports, usbC: '2 × Thunderbolt 4', headphoneJack: 'yes' },
      build: { ...draft.specs.build, weightKg: '1.28', thicknessMm: '14.9' },
      extras: [{ key: 'e1', group: 'input', label: 'Stylus', value: 'Active pen' }, blankLaptopExtra('e2')],
    },
    variants: [
      { key: 'v1', processor: 'Core 7', graphics: '', ramGb: '16', storageGb: '1024', price: '₹1,29,990' },
      blankLaptopVariant('v2'),
      { key: 'v3', processor: 'Core 9', graphics: '', ramGb: '32', storageGb: '1024', price: 'Rs. 1,49,990' },
    ],
    colors: [{ key: 'col1', name: 'Blue', hex: '#2B3A55' }, blankColor('col2')],
    stores: [
      { key: 's1', store: 'Example Store', url: 'https://shop.example/airbook', price: '1,24,990' },
      blankStore('s2'),
    ],
    priceUpdatedAt: '2026-12-01',
    score: '8.6',
    subScores: { ...draft.subScores, keyboard: '8' },
    verdict: 'A fine laptop.',
    pros: [{ key: 'p1', text: ' Great screen ' }, blankLine('p2')],
    cons: [{ key: 'n1', text: 'Soldered RAM' }],
    reviewHtml: '<p>Long review</p>',
    reviewer: 'Staff',
  };
}

function prismaError(code: string, meta?: Record<string, unknown>): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(`Prisma error ${code}`, { code, clientVersion: 'test', meta });
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof mocks.Redirect) return error.url;
    throw error;
  }
  throw new Error('Expected a redirect.');
}

/* ------------------------------------------------------------ form model */

describe('laptop form model: draft to save payload', () => {
  it('drops blank fields and rows, keeps the chip per configuration and converts only what the schema needs', () => {
    const { input, rowMap } = laptopDraftToInput(filledDraft());
    expect(input).toMatchObject({
      brand: 'Acme',
      model: 'AirBook 14',
      slug: 'acme-airbook-14',
      published: true,
      specs: {
        processor: { name: 'Acme Core 7', boostGhz: '4.8' },
        memory: { ramUpgradeable: false, maxRamGb: '32' },
        display: { sizeInches: '14', type: 'OLED', refreshRate: '120', touch: true },
        ports: { usbC: '2 × Thunderbolt 4', headphoneJack: true },
        extras: [{ group: 'input', label: 'Stylus', value: 'Active pen' }],
      },
      variants: [
        { processor: 'Core 7', ramGb: 16, storageGb: 1024, price: '1,29,990' },
        { processor: 'Core 9', ramGb: 32, storageGb: 1024, price: '1,49,990' },
      ],
      colors: [{ name: 'Blue', hex: '#2B3A55' }],
      stores: [{ store: 'Example Store', url: 'https://shop.example/airbook', price: '1,24,990' }],
      score: 8.6,
      subScores: { keyboard: '8' },
      pros: ['Great screen'],
      cons: ['Soldered RAM'],
    });
    expect((input.variants as unknown[])[0]).not.toHaveProperty('graphics');
    expect(input).not.toHaveProperty('imageAlt');
    expect(rowMap).toEqual({
      'specs.extras': ['e1'],
      variants: ['v1', 'v3'],
      colors: ['col1'],
      stores: ['s1'],
      pros: ['p1'],
      cons: ['n1'],
    });
  });

  it('produces a payload the server schema accepts and parses', () => {
    const parsed = laptopInputSchema.parse(laptopDraftToInput(filledDraft()).input);
    expect(parsed.specs.display).toEqual({ sizeInches: 14, type: 'OLED', refreshRate: 120, touch: true });
    expect(parsed.variants[0]).toEqual({ processor: 'Core 7', ramGb: 16, storageGb: 1024, price: 129990 });
    expect(parsed.subScores).toEqual({ keyboard: 8 });
  });

  it('uses the typed slug once edited, the automatic one before, and asks for one when the name has no letters', () => {
    const draft = filledDraft();
    expect(laptopAutoSlug(draft)).toBe('acme-airbook-14');
    expect(laptopDraftToInput({ ...draft, slug: 'custom', slugEdited: true }).input.slug).toBe('custom');
    expect(laptopAutoSlug({ brand: '', model: '' })).toBe('');
    expect(laptopAutoSlug({ brand: 'ノート', model: 'パソコン' })).toBe('');
  });

  it('treats untouched rows as blank', () => {
    expect(isBlankLaptopRow('variants', blankLaptopVariant('x'))).toBe(true);
    expect(isBlankLaptopRow('variants', { ...blankLaptopVariant('x'), processor: 'Core 7' })).toBe(false);
    expect(isBlankLaptopRow('specs.extras', blankLaptopExtra('x'))).toBe(true);
    expect(isBlankLaptopRow('colors', blankColor('x'))).toBe(true);
  });
});

describe('laptop form model: errors, labels and sections', () => {
  it('maps payload indexes back to row keys and names fields the way the form shows them', () => {
    const draft = filledDraft();
    const { rowMap } = laptopDraftToInput(draft);
    expect(remapLaptopErrorPaths({ 'variants.1.price': 'Whole rupees.', brand: 'x' }, rowMap)).toEqual({
      'variants.v3.price': 'Whole rupees.',
      brand: 'x',
    });
    // Rows are numbered as the form shows them, blank rows included: v3 is the third row.
    expect(laptopFieldLabel('variants.v3.processor', draft)).toBe('Configuration 3: processor');
    expect(laptopFieldLabel('specs.display.sizeInches', draft)).toBe('Display: Screen size (inches)');
    expect(laptopFieldLabel('specs.ports.usbC', draft)).toBe('Ports and connectivity: USB-C');
    expect(laptopFieldLabel('subScores.keyboard', draft)).toBe('Keyboard and trackpad sub-score');
    expect(laptopFieldLabel('specs.extras.e1.label', draft)).toBe('Extra row 1: name');
    expect(laptopFieldLabel('headline', draft)).toBe('Band headline');
  });

  it('puts every field in its section and sorts the summary in form order', () => {
    const draft = filledDraft();
    const summary = laptopErrorSummary({ 'subScores.keyboard': 'a', brand: 'b', 'specs.build.weightKg': 'c' }, draft);
    expect(summary.map((item) => item.section)).toEqual(['basics', 'specs', 'review']);
  });

  it('describes every spec the schema stores, with yes/no fields exactly where the schema has booleans', () => {
    for (const group of LAPTOP_SPEC_GROUP_KEYS) {
      const section = laptopSpecsSchema.shape[group].unwrap();
      const fields = section.shape as Record<string, z.ZodTypeAny>;
      const schemaFields = Object.keys(fields).sort();
      const formFields = LAPTOP_SPEC_FIELDS[group].fields.map((field) => field.name).sort();
      expect(formFields, group).toEqual(schemaFields);
      for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
        const parsesBoolean = fields[field.name]?.safeParse(true).success === true;
        expect(field.kind === 'yesno', `${group}.${field.name}`).toBe(parsesBoolean);
      }
    }
    expect(LAPTOP_LIST_LIMITS.variants).toBe(12);
  });
});

describe('laptop form model: previews and counts', () => {
  it('previews specs, configurations, price and score from loosely typed text', () => {
    const draft = filledDraft();
    expect(previewLaptopSpecs(draft).display).toEqual({ sizeInches: 14, type: 'OLED', refreshRate: 120, touch: true });
    expect(previewLaptopSpecs(draft).memory).toEqual({ ramUpgradeable: false, maxRamGb: 32 });
    expect(previewLaptopVariants(draft)).toEqual([
      { ramGb: 16, storageGb: 1024, price: 129990, processor: 'Core 7' },
      { ramGb: 32, storageGb: 1024, price: 149990, processor: 'Core 9' },
    ]);
    // Launch prices win over store prices, as for phones.
    expect(previewLaptopPriceFrom(draft)).toBe(129990);
    expect(previewLaptopScore(draft)).toBe(8.6);
    expect(previewLaptopScore({ ...draft, score: '11' })).toBeNull();
  });

  it('counts filled fields per section', () => {
    const draft = filledDraft();
    expect(countLaptopFilled(draft, 'basics')).toBe(4);
    expect(countLaptopFilled(draft, 'look')).toBe(1);
    expect(countLaptopFilled(draft, 'specs')).toBe(16);
    expect(countLaptopFilled(draft, 'prices')).toBe(5);
    expect(countLaptopFilled(draft, 'review')).toBe(7);
    expect(countLaptopFilled(emptyLaptopDraft(), 'specs')).toBe(0);
  });
});

describe('laptop form model: AI fill', () => {
  const facts: ExtractedLaptopFacts = {
    brand: 'Acme',
    model: 'AirBook 14',
    launchDate: '2026-03-01',
    specs: {
      display: { sizeInches: 14, touch: true },
      battery: { capacityWh: 75 },
      memory: { ramUpgradeable: false },
      extras: [{ group: 'other', label: 'Security', value: 'TPM 2.0' }],
    },
    variants: [{ processor: 'Core 7', ramGb: 16, storageGb: 1024, price: 129990 }],
    colors: [{ name: 'Blue', hex: '#2b3a55' }],
  };

  it('turns validated facts into form strings and counts them', () => {
    const fill = laptopFactsToDraftFill(facts);
    expect(fill).toEqual({
      brand: 'Acme',
      model: 'AirBook 14',
      launchDate: '2026-03-01',
      specs: {
        display: { sizeInches: '14', touch: 'yes' },
        battery: { capacityWh: '75' },
        memory: { ramUpgradeable: 'no' },
        extras: [{ group: 'other', label: 'Security', value: 'TPM 2.0' }],
      },
      variants: [{ processor: 'Core 7', graphics: '', ramGb: '16', storageGb: '1024', price: '129990' }],
      colors: [{ name: 'Blue', hex: '#2b3a55' }],
    });
    expect(countLaptopFill(fill)).toBe(3 + 2 + 1 + 1 + 1 + 1 + 1);
  });

  it('fills only empty fields, never renames the laptop, and lists what it kept', () => {
    const draft = { ...emptyLaptopDraft(), brand: 'Other', model: 'Thing' };
    draft.specs.battery.capacityWh = '70';
    let keys = 0;
    const result = mergeLaptopAiFill(draft, laptopFactsToDraftFill(facts), {
      overwrite: false,
      makeKey: () => `k${(keys += 1)}`,
    });
    expect(result.draft.brand).toBe('Other');
    expect(result.draft.specs.display.sizeInches).toBe('14');
    expect(result.draft.specs.display.touch).toBe('yes');
    expect(result.draft.specs.battery.capacityWh).toBe('70');
    expect(result.draft.variants).toEqual([
      { key: 'k2', processor: 'Core 7', graphics: '', ramGb: '16', storageGb: '1024', price: '129990' },
    ]);
    // Brand and model are never replaced; the typed battery figure is kept too.
    expect(result.kept).toEqual(['Brand', 'Model', 'Battery and charging: Capacity (Wh)']);
    expect(result.changes.map((change) => change.label)).toEqual([
      'Launch date',
      'Memory and storage: Upgradeable RAM',
      'Display: Screen size (inches)',
      'Display: Touchscreen',
      'Extra rows',
      'Configurations',
      'Colours',
    ]);
    expect(result.changes.find((change) => change.path === 'variants')?.value).toBe(
      'Core 7 · 16 GB + 1024 GB (₹1,29,990)',
    );
    expect(result.changes.find((change) => change.path === 'specs.display.touch')?.value).toBe('Yes');
  });

  it('replaces typed values when asked, except brand and model', () => {
    const draft = { ...emptyLaptopDraft(), brand: 'Other', model: 'Thing' };
    draft.specs.battery.capacityWh = '70';
    const result = mergeLaptopAiFill(draft, laptopFactsToDraftFill(facts), { overwrite: true, makeKey: () => 'k' });
    expect(result.draft.specs.battery.capacityWh).toBe('75');
    expect(result.draft.brand).toBe('Other');
    expect(result.kept).toEqual(['Brand', 'Model']);
  });
});

/* ------------------------------------------------------------- admin lib */

describe('admin: buildLaptopWriteData and the record', () => {
  const parsed = (draft: LaptopDraft = filledDraft()): ReturnType<typeof laptopInputSchema.parse> =>
    laptopInputSchema.parse(laptopDraftToInput(draft).input);

  it('marks the row a laptop, derives the brand slug and lowest price and stamps the first publish', () => {
    const data = buildLaptopWriteData(parsed(), { slug: 'acme-airbook-14', existing: null, now: NOW });
    expect(data).toMatchObject({
      kind: 'LAPTOP',
      slug: 'acme-airbook-14',
      brandSlug: 'acme',
      published: true,
      publishedAt: NOW,
      // The lowest launch price, not the lower store price: launch prices win, as for phones.
      priceFrom: 129990,
      pros: ['Great screen'],
    });
    expect(data.specs).toMatchObject({ display: { sizeInches: 14, touch: true }, memory: { ramUpgradeable: false } });
    expect(data.variants).toEqual([
      { processor: 'Core 7', ramGb: 16, storageGb: 1024, price: 129990 },
      { processor: 'Core 9', ramGb: 32, storageGb: 1024, price: 149990 },
    ]);
    expect(data.subScores).toEqual({ keyboard: 8 });
  });

  it('turns a stored row into the form record and back without loss', () => {
    const row: Phone = {
      id: LAPTOP_ID,
      kind: 'LAPTOP',
      slug: 'acme-airbook-14',
      previousSlugs: [],
      brand: 'Acme',
      brandSlug: 'acme',
      model: 'AirBook 14',
      tagline: null,
      published: true,
      publishedAt: NOW,
      launchDate: new Date('2026-03-01T00:00:00.000Z'),
      imageUrl: null,
      imageAlt: null,
      palette: 'lilac',
      headline: null,
      specs: { display: { sizeInches: 14, touch: true }, cameras: [{ role: 'main', megapixels: 50 }] },
      variants: [{ processor: 'Core 7', ramGb: 16, storageGb: 1024, price: 129990 }],
      colors: [{ name: 'Blue', hex: '#2b3a55' }],
      stores: [],
      priceFrom: 129990,
      priceUpdatedAt: null,
      score: 8.6,
      subScores: { keyboard: 8, camera: 9 },
      verdict: null,
      pros: [],
      cons: [],
      reviewHtml: null,
      reviewer: null,
      metaTitle: null,
      metaDescription: null,
      ogImageUrl: null,
      noindex: false,
      createdAt: LOADED_AT,
      updatedAt: LOADED_AT,
    };
    const record = toAdminLaptopRecord(row);
    // Phone-shaped JSON (cameras, a camera sub-score) is dropped, not shown.
    expect(record.specs).toEqual({ display: { sizeInches: 14, touch: true } });
    expect(record.subScores).toEqual({ keyboard: 8 });
    expect(record.updatedAt).toBe(LOADED_AT.toISOString());
    const draft = laptopDraftFromRecord(record);
    expect(draft.specs.display).toMatchObject({ sizeInches: '14', touch: 'yes' });
    expect(draft.variants).toEqual([
      { key: 'r0', processor: 'Core 7', graphics: '', ramGb: '16', storageGb: '1024', price: '129990' },
    ]);
    expect(draft.subScores.keyboard).toBe('8');
    expect(draft.palette).toBe('lilac');
    const roundTrip = laptopInputSchema.parse(laptopDraftToInput(draft).input);
    expect(roundTrip.variants).toEqual(record.variants);
    expect(roundTrip.specs).toEqual(record.specs);
  });
});

/* -------------------------------------------------------------------- AI */

describe('AI: reading laptop answers', () => {
  it('keeps valid values and drops invalid ones one by one, de-duplicating configurations by chip', () => {
    const facts = readExtractedLaptopFacts({
      brand: 'Dell',
      model: 'XPS 13',
      launchDate: '2024-06-18',
      processor: { name: 'Snapdragon X Elite', cores: null, boostGhz: 'fast', npuTops: 45 },
      display: { sizeInches: 13.4, refreshRate: 120, touch: null },
      battery: { capacityWh: 55, chargerW: 60 },
      ports: { usbC: '2 × USB4', headphoneJack: false },
      cameras: [{ role: 'main', megapixels: 50 }],
      variants: [
        { ramGb: 16, storageGb: 512, price: 139990 },
        { ramGb: 16, storageGb: 512 },
        { processor: 'X1E-78', ramGb: 16, storageGb: 512 },
        { ramGb: 'lots', storageGb: 512 },
      ],
      colors: [
        { name: 'Platinum', hex: 'silver' },
        { name: 'Platinum', hex: '#c9cbcd' },
      ],
    });
    expect(facts.brand).toBe('Dell');
    expect(facts.launchDate).toBe('2024-06-18');
    expect(facts.specs).toEqual({
      processor: { name: 'Snapdragon X Elite', npuTops: 45 },
      display: { sizeInches: 13.4, refreshRate: 120 },
      battery: { capacityWh: 55, chargerW: 60 },
      ports: { usbC: '2 × USB4', headphoneJack: false },
    });
    expect(facts.variants).toEqual([
      { ramGb: 16, storageGb: 512, price: 139990 },
      { processor: 'X1E-78', ramGb: 16, storageGb: 512 },
    ]);
    expect(facts.colors).toEqual([{ name: 'Platinum', hex: '#3a3f46' }]);
    expect(readExtractedLaptopFacts('nonsense')).toEqual({ specs: {}, variants: [], colors: [] });
  });

  it('asks for every field the specs schema stores', () => {
    const properties = LAPTOP_FACTS_SCHEMA.properties ?? {};
    for (const [group, section] of Object.entries(laptopSpecsSchema.shape)) {
      expect(properties, group).toHaveProperty(group);
      if (group === 'extras') continue;
      const asked = Object.keys(properties[group]?.properties ?? {}).sort();
      const stored = (section as z.ZodOptional<z.ZodObject<z.ZodRawShape>>).unwrap().shape;
      expect(asked, group).toEqual(Object.keys(stored).sort());
    }
    expect(Object.keys(properties.variants?.items?.properties ?? {})).toEqual([
      'processor',
      'graphics',
      'ramGb',
      'storageGb',
      'price',
    ]);
  });
});

/* ----------------------------------------------------------- the actions */

describe('saveLaptopAction', () => {
  const input = (draft: LaptopDraft = filledDraft()): Record<string, unknown> => laptopDraftToInput(draft).input;
  const loaded = {
    slug: 'acme-airbook-14',
    published: true,
    publishedAt: NOW,
    previousSlugs: [] as string[],
    updatedAt: LOADED_AT,
  };
  const echoSaved = (args: { where: { id: string }; data: Record<string, unknown> }): Record<string, unknown> => ({
    id: args.where.id,
    slug: args.data.slug,
    published: args.data.published,
    previousSlugs: args.data.previousSlugs,
    updatedAt: SAVED_AT,
  });

  it('refuses callers who are not admins and invalid laptops', async () => {
    mocks.session.current = null;
    expect(await saveLaptopAction(null, input())).toEqual({
      ok: false,
      message: 'Not authorised. Please sign in again.',
    });
    mocks.session.current = { userId: 'user_x' };
    const bad = await saveLaptopAction(null, { brand: 'Acme', model: 'X', specs: { display: { sizeInches: 40 } } });
    expect(bad).toMatchObject({ ok: false, fieldErrors: { 'specs.display.sizeInches': expect.any(String) } });
    expect(mocks.phone.create).not.toHaveBeenCalled();
  });

  it('creates a laptop under the automatic slug with kind LAPTOP and refreshes the laptop pages', async () => {
    mocks.phone.create.mockResolvedValue({
      id: NEW_ID,
      slug: 'acme-airbook-14',
      published: true,
      previousSlugs: [],
      updatedAt: SAVED_AT,
    });
    const result = await saveLaptopAction(null, input());
    expect(result).toEqual({
      ok: true,
      id: NEW_ID,
      slug: 'acme-airbook-14',
      published: true,
      updatedAt: SAVED_AT.toISOString(),
      message: 'Published. The page is live.',
    });
    expect(mocks.phone.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: 'LAPTOP',
        slug: 'acme-airbook-14',
        brandSlug: 'acme',
        publishedAt: expect.any(Date),
      }),
      select: SELECT_SAVED,
    });
    expect(mocks.revalidateLaptopContent).toHaveBeenCalledWith(['acme-airbook-14']);
    expect(mocks.revalidateLaptopAdminViews).toHaveBeenCalledOnce();
  });

  it('updates only a laptop with the version the form loaded, and refuses a stale form', async () => {
    mocks.phone.findUnique.mockResolvedValue(loaded);
    mocks.phone.update.mockImplementation(echoSaved);
    const ok = await saveLaptopAction(LAPTOP_ID, input(), LOADED_AT.toISOString());
    expect(ok).toMatchObject({ ok: true, id: LAPTOP_ID, message: 'Changes published.' });
    expect(mocks.phone.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: LAPTOP_ID, kind: 'LAPTOP' } }),
    );
    expect(mocks.phone.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: LAPTOP_ID, updatedAt: LOADED_AT } }),
    );

    mocks.phone.update.mockClear();
    mocks.phone.findUnique.mockResolvedValue({ ...loaded, updatedAt: SAVED_AT });
    const stale = await saveLaptopAction(LAPTOP_ID, input(), LOADED_AT.toISOString());
    expect(stale).toMatchObject({ ok: false, message: expect.stringContaining('changed in another tab') });
    expect(mocks.phone.update).not.toHaveBeenCalled();
  });

  it('turns a duplicate slug (phone or laptop) into a slug field error and a missing row into a message', async () => {
    mocks.phone.create.mockRejectedValue(prismaError('P2002', { target: ['slug'] }));
    expect(await saveLaptopAction(null, input())).toMatchObject({
      ok: false,
      fieldErrors: { slug: 'That URL is already used by another phone or laptop.' },
    });
    mocks.phone.findUnique.mockResolvedValue(null);
    expect(await saveLaptopAction(LAPTOP_ID, input(), LOADED_AT.toISOString())).toMatchObject({
      ok: false,
      message: expect.stringContaining('no longer exists'),
    });
  });
});

describe('deleteLaptopAction', () => {
  it('deletes only laptops, refreshing their URLs, and refuses non-admins', async () => {
    mocks.phone.delete.mockResolvedValue({
      slug: 'acme-airbook-14',
      brand: 'Acme',
      model: 'AirBook 14',
      published: true,
      previousSlugs: ['acme-airbook'],
    });
    expect(await deleteLaptopAction(LAPTOP_ID)).toEqual({ ok: true, message: 'Acme AirBook 14 was deleted.' });
    expect(mocks.phone.delete).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: LAPTOP_ID, kind: 'LAPTOP' } }),
    );
    expect(mocks.revalidateLaptopContent).toHaveBeenCalledWith(['acme-airbook-14', 'acme-airbook']);
    mocks.session.current = null;
    expect(await deleteLaptopAction(LAPTOP_ID)).toMatchObject({ ok: false });
  });
});

describe('fillLaptopWithAiAction', () => {
  const sheet = 'Display: 14-inch OLED, 2880 x 1800, 120 Hz. Battery: 75 Wh. Weight 1.28 kg.';

  it('returns laptop form values for the admin to check, without saving anything', async () => {
    mocks.extractLaptopFacts.mockResolvedValue({
      model: 'Zenbook 14',
      specs: { display: { sizeInches: 14, type: 'OLED', refreshRate: 120 }, battery: { capacityWh: 75 } },
      variants: [],
      colors: [],
    } satisfies ExtractedLaptopFacts);
    const result = await fillLaptopWithAiAction(sheet, { brand: 'ASUS', model: 'Zenbook 14' });
    expect(result).toEqual({
      ok: true,
      found: 5,
      fill: {
        model: 'Zenbook 14',
        specs: { display: { sizeInches: '14', type: 'OLED', refreshRate: '120' }, battery: { capacityWh: '75' } },
      },
    });
    expect(mocks.phone.create).not.toHaveBeenCalled();
    expect(mocks.extractLaptopFacts).toHaveBeenCalledWith(sheet, { brand: 'ASUS', model: 'Zenbook 14' });
  });

  it('warns when the sheet describes another laptop and explains an empty result', async () => {
    mocks.extractLaptopFacts.mockResolvedValue({
      brand: 'ASUS',
      model: 'Zenbook 14X',
      specs: { display: { sizeInches: 14.5 } },
      variants: [],
      colors: [],
    });
    expect(await fillLaptopWithAiAction(sheet, { brand: 'ASUS', model: 'Zenbook 14' })).toMatchObject({
      ok: true,
      warning: expect.stringContaining('ASUS Zenbook 14X'),
    });
    mocks.extractLaptopFacts.mockResolvedValue({ specs: {}, variants: [], colors: [] });
    expect(await fillLaptopWithAiAction(sheet, { brand: '', model: '' })).toEqual({
      ok: false,
      message: 'No specifications were found in that text. Paste the spec sheet itself rather than a link.',
    });
  });

  it('checks the text and the setup before calling the AI', async () => {
    expect(await fillLaptopWithAiAction('short', { brand: '', model: '' })).toMatchObject({ ok: false });
    mocks.aiConfigured.current = false;
    expect(await fillLaptopWithAiAction(sheet, { brand: '', model: '' })).toMatchObject({
      ok: false,
      message: expect.stringContaining('GEMINI_API_KEY'),
    });
    expect(mocks.extractLaptopFacts).not.toHaveBeenCalled();
  });
});

/* --------------------------------------------------------- preview route */

describe('GET /api/phones/preview for laptops', () => {
  const request = (query: string): Request => new Request(`https://cms.example/api/phones/preview${query}`);

  it('opens the laptop page in draft mode for a laptop id', async () => {
    mocks.phone.findUnique.mockResolvedValue({ slug: 'acme-airbook-14', kind: 'LAPTOP' });
    expect(await redirectOf(previewRoute(request(`?id=${LAPTOP_ID}`)))).toBe('/laptops/acme-airbook-14');
    expect(mocks.draft.enable).toHaveBeenCalledOnce();
  });

  it('returns to the laptop list when leaving a laptop preview, and to the phone list otherwise', async () => {
    expect(await redirectOf(previewRoute(request('?exit=1&kind=LAPTOP')))).toBe('/dashboard/laptops');
    expect(await redirectOf(previewRoute(request('?exit=1&kind=TABLET')))).toBe('/dashboard/phones');
    expect(mocks.draft.disable).toHaveBeenCalledTimes(2);
  });

  it('sends a firstErrors-shaped error for a laptop id that is not a uuid', async () => {
    expect((await previewRoute(request('?id=laptop'))).status).toBe(400);
    expect(Object.keys(firstErrors(laptopInputSchema.safeParse({}).error!))).toEqual(['brand', 'model']);
  });
});
