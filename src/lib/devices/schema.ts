import { z } from 'zod';
import { amazonTagIn, asinToUrl, canonicalAmazonUrl, isAmazonUrl } from '../phones/affiliate';
import { PALETTE_KEYS, type PaletteKey } from '../phones/palettes';
import { RESERVED_DEVICE_SLUGS } from './kinds';
import { DEVICE_LIMITS, READER_REVIEW_LIMITS, type ColorOption, type StoreLink, type Variant } from './types';

/**
 * Zod building blocks shared by every device kind (ADR-021): the optional
 * field primitives, the slug rule, variants, colours and store links with the
 * Amazon rules, the admin input-schema builder, the reader-review schema and
 * tolerant readers for JSON already stored in the database. Messages say how
 * to fix the field, because they are shown next to it.
 */

export const blankToUndefined = (value: unknown): unknown =>
  value === null || (typeof value === 'string' && value.trim() === '') ? undefined : value;

/** Optional trimmed text: '' and null become undefined. */
export function optionalText(max: number, label = 'This field'): z.ZodType<string | undefined, z.ZodTypeDef, unknown> {
  return z.preprocess(
    blankToUndefined,
    z.string().trim().max(max, `${label} must be ${max} characters or fewer.`).optional(),
  );
}

/** Optional number from a form value: '' and null become undefined, numeric strings are parsed. */
export function optionalNumber(
  min: number,
  max: number,
  label = 'This value',
): z.ZodType<number | undefined, z.ZodTypeDef, unknown> {
  return z.preprocess(
    (value) => {
      const blank = blankToUndefined(value);
      return typeof blank === 'string' ? Number(blank.replace(/,/g, '')) : blank;
    },
    z
      .number({ invalid_type_error: `${label} must be a number.` })
      .finite(`${label} must be a number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .optional(),
  );
}

/** Optional yes/no from a form value. */
export const optionalFlag = z.boolean().optional();

export const httpsUrl = z
  .string()
  .trim()
  .url('Enter a full URL starting with https://.')
  .refine((value) => value.startsWith('https://'), 'Enter a full URL starting with https://.');

export const optionalHttpsUrl = z.preprocess(blankToUndefined, httpsUrl.optional());

/** 'YYYY-MM-DD' (from <input type="date">) or a full ISO string. */
export const optionalDate = z.preprocess(
  blankToUndefined,
  z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Enter a valid date.')
    .transform((value) => new Date(value))
    .optional(),
);

export const DEVICE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The URL slug rule, with an example in the message that fits the kind. */
export function deviceSlugSchema(example: string): z.ZodType<string, z.ZodTypeDef, unknown> {
  return z
    .string()
    .trim()
    .min(1, 'Enter a URL slug.')
    .max(DEVICE_LIMITS.slug, `Keep the slug to ${DEVICE_LIMITS.slug} characters or fewer.`)
    .regex(DEVICE_SLUG_PATTERN, `Use lowercase letters, numbers and single hyphens, like ${example}.`)
    .refine(
      (value) => !(RESERVED_DEVICE_SLUGS as readonly string[]).includes(value),
      'That slug is reserved by the site. Add the brand or model to it.',
    );
}

/** Short text at the shared limit, for spec fields. */
export const shortText = (label: string): ReturnType<typeof optionalText> =>
  optionalText(DEVICE_LIMITS.shortText, label);
export const longText = (label: string): ReturnType<typeof optionalText> => optionalText(DEVICE_LIMITS.longText, label);

/** An admin's free-form spec row, filed under one of the kind's groups. */
export function extraSpecSchema<Group extends string>(groups: readonly [Group, ...Group[]]): z.ZodTypeAny {
  return z
    .array(
      z.object({
        group: z.enum(groups, { errorMap: () => ({ message: 'Choose a section for this row.' }) }),
        label: z.string().trim().min(1, 'Name this row.').max(40, 'Row names must be 40 characters or fewer.'),
        value: z
          .string()
          .trim()
          .min(1, 'Enter a value.')
          .max(DEVICE_LIMITS.longText, `Values must be ${DEVICE_LIMITS.longText} characters or fewer.`),
      }),
    )
    .max(DEVICE_LIMITS.extras, `Add at most ${DEVICE_LIMITS.extras} extra rows.`)
    .optional();
}

export const variantShape = {
  ramGb: z
    .number({ invalid_type_error: 'Enter the RAM in GB.' })
    .int('RAM must be a whole number of GB.')
    .min(1, 'Enter the RAM in GB.')
    .max(256, 'RAM must be 256 GB or less.'),
  storageGb: z
    .number({ invalid_type_error: 'Enter the storage in GB.' })
    .int('Storage must be a whole number of GB.')
    .min(8, 'Enter the storage in GB (1 TB = 1024).')
    .max(16_384, 'Storage must be 16 TB (16384 GB) or less.'),
  price: optionalNumber(1, 10_000_000, 'Price'),
};

/** One RAM + storage configuration, as stored or as an AI answer. Kinds extend it. */
export const variantSchema = z.object(variantShape);

export const colorSchema = z.object({
  name: z.string().trim().min(1, 'Name the colour.').max(40, 'Colour names must be 40 characters or fewer.'),
  hex: z
    .string()
    .trim()
    .regex(/^#[0-9a-f]{6}$/i, 'Pick a colour.')
    .transform((value) => value.toLowerCase()),
});

const storeName = z.string().trim().min(1, 'Name the store.').max(40, 'Store names must be 40 characters or fewer.');
const storePrice = optionalNumber(1, 10_000_000, 'Price');

/**
 * A pasted link, or a bare Amazon ASIN. An Amazon link is saved in its
 * canonical form, and one that already carries an affiliate tag is refused:
 * the site adds its own when the page renders (affiliate.ts).
 */
const storeUrlInput = z.preprocess(
  (value) => (typeof value === 'string' ? (asinToUrl(value) ?? value) : value),
  httpsUrl
    .refine(
      (value) => amazonTagIn(value) === null,
      'Remove the tag= part of this Amazon link: the site adds its own affiliate tag.',
    )
    .transform(canonicalAmazonUrl),
);

/** Amazon allows a price only from its own API, under a day old; the site has no such feed. */
export const AMAZON_PRICE_RULE = {
  path: ['price'],
  message: 'Amazon does not allow prices entered by hand. Leave this empty: the page says "Check price on Amazon".',
};
export const noAmazonPrice = (row: { url: string; price?: number | undefined }): boolean =>
  !(isAmazonUrl(row.url) && row.price !== undefined);

export const storeShape = z.object({ store: storeName, url: storeUrlInput, price: storePrice });

/** A store link from the admin form or an AI answer. */
export const storeSchema = storeShape.refine(noAmazonPrice, AMAZON_PRICE_RULE);

/**
 * A stored row, read leniently so no link is lost: an old link's tag is
 * stripped by the canonical form, and an Amazon price saved before the rule
 * is dropped rather than failing the row.
 */
const storedStoreSchema = z
  .object({ store: storeName, url: httpsUrl.transform(canonicalAmazonUrl), price: storePrice })
  .transform(({ price, ...rest }): StoreLink =>
    isAmazonUrl(rest.url) || price === undefined ? rest : { ...rest, price },
  );

/**
 * Saved prices are whole rupees. priceFrom is an Int column, so paise would be
 * cut off there but kept in the variants JSON, and the page would show two
 * different prices. variantSchema and storeSchema, which also read stored rows
 * and AI answers, stay lenient: a price saved with paise before this rule
 * still shows, and the next save asks for a whole number.
 */
export const wholeRupees = {
  price: optionalNumber(1, 10_000_000, 'Price').refine(
    (value) => value === undefined || Number.isInteger(value),
    'Enter the price in whole rupees, without paise.',
  ),
};

/** { design: optionalNumber(1, 10), … } for a kind's sub-score keys. */
export function subScoreShape<Key extends string>(
  keys: readonly Key[],
): Record<Key, ReturnType<typeof optionalNumber>> {
  return Object.fromEntries(keys.map((key) => [key, optionalNumber(1, 10, 'Sub-score')])) as Record<
    Key,
    ReturnType<typeof optionalNumber>
  >;
}

export const listOfShortTexts = (label: string): z.ZodType<string[], z.ZodTypeDef, unknown> =>
  z.preprocess(
    (value) =>
      Array.isArray(value) ? value.filter((item) => typeof item !== 'string' || item.trim() !== '') : (value ?? []),
    z
      .array(
        z
          .string()
          .trim()
          .max(DEVICE_LIMITS.listItem, `Each ${label} must be ${DEVICE_LIMITS.listItem} characters or fewer.`),
      )
      .max(DEVICE_LIMITS.listItems, `Add at most ${DEVICE_LIMITS.listItems} ${label}s.`),
  );

export const scoreSchema = z.preprocess(
  blankToUndefined,
  z
    .number({ invalid_type_error: 'The score must be a number.' })
    .min(1, 'Scores run from 1 to 10.')
    .max(10, 'Scores run from 1 to 10.')
    .transform((value) => Math.round(value * 10) / 10)
    .optional(),
);

export interface DeviceInputParts<
  Specs extends z.ZodTypeAny,
  V extends z.ZodObject<typeof variantShape>,
  Key extends string,
> {
  /** The kind's spec schema (every section optional). */
  specs: Specs;
  /** The kind's variant row (variantSchema, or an extension of it). */
  variant: V;
  subScoreKeys: readonly Key[];
  /** Examples for the messages: "Samsung", "Galaxy S23 Ultra", "samsung-galaxy-s23". */
  examples: { brand: string; model: string; slug: string };
}

/** The fields of a kind's admin input schema (see buildDeviceInputSchema). */
function deviceInputShape<Specs extends z.ZodTypeAny, V extends z.ZodObject<typeof variantShape>, Key extends string>({
  specs,
  variant,
  subScoreKeys,
  examples,
}: DeviceInputParts<Specs, V, Key>) {
  return {
    brand: z
      .string({ invalid_type_error: 'Enter the brand.' })
      .trim()
      .min(1, `Enter the brand, for example ${examples.brand}.`)
      .max(DEVICE_LIMITS.brand, `Keep the brand to ${DEVICE_LIMITS.brand} characters or fewer.`),
    model: z
      .string({ invalid_type_error: 'Enter the model.' })
      .trim()
      .min(1, `Enter the model, for example ${examples.model}.`)
      .max(DEVICE_LIMITS.model, `Keep the model to ${DEVICE_LIMITS.model} characters or fewer.`),
    slug: z.preprocess(blankToUndefined, deviceSlugSchema(examples.slug).optional()),
    tagline: optionalText(DEVICE_LIMITS.tagline, 'Tagline'),
    published: z.boolean().default(false),
    launchDate: optionalDate,
    imageUrl: optionalHttpsUrl,
    imageAlt: optionalText(DEVICE_LIMITS.imageAlt, 'Image description'),
    palette: z
      .enum(PALETTE_KEYS as [PaletteKey, ...PaletteKey[]], {
        errorMap: () => ({ message: 'Choose a poster colour scheme.' }),
      })
      .default('graphite'),
    headline: optionalText(DEVICE_LIMITS.headline, 'Headline'),
    specs: specs.default({}),
    variants: z
      .array(variant.extend(wholeRupees))
      .max(DEVICE_LIMITS.variants, `Add at most ${DEVICE_LIMITS.variants} variants.`)
      .default([]),
    colors: z.array(colorSchema).max(DEVICE_LIMITS.colors, `Add at most ${DEVICE_LIMITS.colors} colours.`).default([]),
    stores: z
      .array(storeShape.extend(wholeRupees).refine(noAmazonPrice, AMAZON_PRICE_RULE))
      .max(DEVICE_LIMITS.stores, `Add at most ${DEVICE_LIMITS.stores} store links.`)
      .default([]),
    priceUpdatedAt: optionalDate,
    score: scoreSchema,
    // preprocess rather than .default({}): zod cannot type an empty default for a generic key set.
    subScores: z.preprocess((value) => value ?? {}, z.object(subScoreShape(subScoreKeys))),
    verdict: optionalText(DEVICE_LIMITS.verdict, 'Verdict'),
    pros: listOfShortTexts('pro'),
    cons: listOfShortTexts('con'),
    reviewHtml: optionalText(DEVICE_LIMITS.reviewHtml, 'Review'),
    reviewer: optionalText(DEVICE_LIMITS.reviewer, 'Reviewer'),
    metaTitle: optionalText(DEVICE_LIMITS.metaTitle, 'SEO title'),
    metaDescription: optionalText(DEVICE_LIMITS.metaDescription, 'Meta description'),
    ogImageUrl: optionalHttpsUrl,
    noindex: z.boolean().default(false),
  };
}

/**
 * Everything the admin form saves, for one kind. `slug` may be blank: the
 * action derives it from brand + model. Kind-specific parts (specs, the
 * variant row, the sub-score keys) are passed in; everything else is shared.
 */
export function buildDeviceInputSchema<
  Specs extends z.ZodTypeAny,
  V extends z.ZodObject<typeof variantShape>,
  Key extends string,
>(parts: DeviceInputParts<Specs, V, Key>): z.ZodObject<ReturnType<typeof deviceInputShape<Specs, V, Key>>> {
  return z.object(deviceInputShape(parts));
}

/** The fields every kind's validated input shares (specs, variants and subScores are kind-typed). */
export type DeviceInputBase = Omit<
  z.output<ReturnType<typeof buildDeviceInputSchema<z.ZodTypeAny, typeof variantSchema, string>>>,
  'specs' | 'variants' | 'subScores'
> & {
  specs: unknown;
  variants: Variant[];
  subScores: Record<string, number | undefined>;
};

export const deviceIdSchema = z.string().uuid('Invalid phone id.');

/** Public reader-review form (ADR-020). Plain text only; React escapes it on render. The field name stays `phoneId` for both kinds. */
export const readerReviewInputSchema = z.object({
  phoneId: deviceIdSchema,
  name: z
    .string({ invalid_type_error: 'Enter your name.' })
    .trim()
    .min(1, 'Enter the name to show with your review.')
    .max(READER_REVIEW_LIMITS.name, `Use ${READER_REVIEW_LIMITS.name} characters or fewer.`),
  rating: z.preprocess(
    (value) => (typeof value === 'string' && value !== '' ? Number(value) : value),
    z
      .number({
        required_error: 'Choose a rating from 1 to 5 stars.',
        invalid_type_error: 'Choose a rating from 1 to 5 stars.',
      })
      .int('Choose a rating from 1 to 5 stars.')
      .min(1, 'Choose a rating from 1 to 5 stars.')
      .max(5, 'Choose a rating from 1 to 5 stars.'),
  ),
  title: optionalText(READER_REVIEW_LIMITS.title, 'The title'),
  body: z
    .string({ invalid_type_error: 'Write your review.' })
    .trim()
    .min(
      READER_REVIEW_LIMITS.bodyMin,
      `Write at least ${READER_REVIEW_LIMITS.bodyMin} characters so other readers learn something.`,
    )
    .max(READER_REVIEW_LIMITS.bodyMax, 'Keep your review under 2,000 characters.'),
});

export type ReaderReviewInput = z.output<typeof readerReviewInputSchema>;

/**
 * Reads specs stored by an older or newer version of a kind's schema: each
 * section is validated on its own and dropped if invalid, so one bad field
 * cannot blank the whole page.
 */
export function readStoredSections<T>(schema: z.ZodObject<z.ZodRawShape>, value: unknown): T {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {} as T;
  const out: Record<string, unknown> = {};
  for (const [key, section] of Object.entries(schema.shape)) {
    const raw = (value as Record<string, unknown>)[key];
    if (raw === undefined) continue;
    const parsed = section.safeParse(raw);
    if (parsed.success && parsed.data !== undefined) out[key] = parsed.data;
  }
  return out as T;
}

export function readList<T>(value: unknown, item: z.ZodType<T, z.ZodTypeDef, unknown>): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const parsed = item.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

export function readStoredColors(value: unknown): ColorOption[] {
  return readList(value, colorSchema);
}

export function readStoredStores(value: unknown): StoreLink[] {
  return readList(value, storedStoreSchema);
}

/** The stored sub-scores of a kind, or {} when the JSON is not an object of 1–10 numbers. */
export function readStoredSubScores<Key extends string>(
  keys: readonly Key[],
  value: unknown,
): Partial<Record<Key, number>> {
  const parsed = z.object(subScoreShape(keys)).safeParse(value ?? {});
  return parsed.success ? (parsed.data as Partial<Record<Key, number>>) : {};
}
