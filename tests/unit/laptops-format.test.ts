import { describe, expect, it } from 'vitest';
import {
  buildLaptopSpecTable,
  formatKg,
  formatWh,
  isDiscreteGpu,
  laptopAutoHeadline,
  laptopDescription,
  laptopKeyLine,
  laptopKeySpecs,
  laptopName,
  laptopQuickAnswers,
  laptopSlug,
  laptopSubScoreList,
  laptopTitle,
  laptopVariantLabel,
  shortCpuName,
  shortGpuName,
} from '@/lib/laptops/format';
import type { LaptopSpecs, LaptopVariant } from '@/lib/laptops/types';

/** The clock every date-dependent call gets. */
const NOW = Date.parse('2026-12-10T12:00:00Z');

/** The seeded Zenbook (prisma/seed-laptops.ts): integrated graphics, OLED, a big battery. */
const ZENBOOK: LaptopSpecs = {
  processor: {
    name: 'Intel Core Ultra 7 155H',
    cores: '16 cores (6P + 8E + 2 LPE), 22 threads',
    boostGhz: 4.8,
    npuTops: 11,
  },
  graphics: { name: 'Intel Arc Graphics' },
  memory: { ramType: 'LPDDR5X-7467', maxRamGb: 32, ramUpgradeable: false, storageType: 'PCIe 4.0 NVMe SSD' },
  display: {
    sizeInches: 14,
    type: 'OLED',
    resolution: '2880 × 1800',
    refreshRate: 120,
    peakBrightness: 600,
    aspectRatio: '16:10',
    colorGamut: '100% DCI-P3',
    touch: true,
  },
  battery: { capacityWh: 75, chargerW: 65, claimedHours: 15, fastCharge: '60% in 49 minutes', usbCCharging: true },
  ports: {
    usbC: '2 × Thunderbolt 4',
    usbA: '1 × USB-A 3.2 Gen 1',
    hdmi: 'HDMI 2.1',
    headphoneJack: true,
    wifi: 'Wi-Fi 6E',
  },
  input: { keyboard: 'Backlit chiclet keyboard', numpad: false, fingerprint: false, faceUnlock: true },
  build: {
    widthMm: 312.4,
    depthMm: 220.1,
    thicknessMm: 14.9,
    weightKg: 1.28,
    materials: 'Aluminium lid and base',
    formFactor: 'Clamshell',
    durability: 'MIL-STD-810H',
  },
  software: { os: 'Windows 11 Home' },
  audio: { speakers: 'Harman Kardon stereo speakers', webcam: '1080p with IR', privacyShutter: false },
};

/** The seeded Legion: a discrete GPU with video memory. */
const LEGION: LaptopSpecs = {
  processor: { name: 'Intel Core i7-14650HX', cores: '16 cores (8P + 8E), 24 threads' },
  graphics: { name: 'NVIDIA GeForce RTX 4060 Laptop GPU', memoryGb: 8, tgpW: 140 },
  memory: { ramUpgradeable: true, maxRamGb: 32 },
  display: { sizeInches: 16, type: 'IPS', refreshRate: 165 },
  battery: { capacityWh: 80, chargerW: 230 },
  build: { weightKg: 2.4, thicknessMm: 25.2 },
};

const ZENBOOK_VARIANTS: LaptopVariant[] = [
  { processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 },
  { processor: 'Core Ultra 9 185H', ramGb: 32, storageGb: 1024, price: 149990 },
];

describe('names, units and chip names', () => {
  it('joins brand and model without repeating the brand, and slugs the result', () => {
    expect(laptopName('Dell', 'XPS 13')).toBe('Dell XPS 13');
    expect(laptopName('Apple', 'Apple MacBook Air')).toBe('Apple MacBook Air');
    expect(laptopSlug('ASUS', 'Zenbook 14 OLED (UX3405)')).toBe('asus-zenbook-14-oled-ux3405');
  });

  it('formats weight and battery capacity', () => {
    expect(formatKg(1.28)).toBe('1.28 kg');
    expect(formatKg(1.2)).toBe('1.2 kg');
    expect(formatKg(2)).toBe('2 kg');
    expect(formatWh(75)).toBe('75 Wh');
    expect(formatWh(52.6)).toBe('52.6 Wh');
  });

  it('shortens chip names to what people say', () => {
    expect(shortGpuName('NVIDIA GeForce RTX 4060 Laptop GPU')).toBe('RTX 4060');
    expect(shortGpuName('AMD Radeon RX 7600S')).toBe('Radeon RX 7600S');
    expect(shortGpuName('Intel Arc Graphics')).toBe('Arc Graphics');
    expect(shortCpuName('Intel Core Ultra 7 155H')).toBe('Core Ultra 7 155H');
    expect(shortCpuName('Qualcomm Snapdragon X Elite')).toBe('Snapdragon X Elite');
    expect(shortCpuName('Core i5-1335U')).toBe('Core i5-1335U');
  });

  it('tells discrete graphics from integrated by memory or family name', () => {
    expect(isDiscreteGpu(LEGION)).toBe(true);
    expect(isDiscreteGpu(ZENBOOK)).toBe(false);
    expect(isDiscreteGpu({ graphics: { name: 'AMD Radeon RX 7600S' } })).toBe(true);
    expect(isDiscreteGpu({ graphics: { name: 'AMD Radeon 780M' } })).toBe(false);
    expect(isDiscreteGpu({ graphics: { name: 'Intel Arc A370M' } })).toBe(true);
    expect(isDiscreteGpu({})).toBe(false);
  });
});

describe('configurations', () => {
  it('labels a configuration with its chip when the maker sells several', () => {
    expect(laptopVariantLabel({ ramGb: 16, storageGb: 512 })).toBe('16 GB + 512 GB');
    expect(laptopVariantLabel(ZENBOOK_VARIANTS[0] as LaptopVariant)).toBe('Core Ultra 7 155H · 16 GB + 1 TB');
    expect(laptopVariantLabel({ graphics: 'NVIDIA GeForce RTX 4070', ramGb: 32, storageGb: 1024 })).toBe(
      'RTX 4070 · 32 GB + 1 TB',
    );
  });
});

describe('key line and headline', () => {
  it('names the chip, the screen, the battery and the weight, and a discrete GPU only when there is one', () => {
    expect(laptopKeyLine(ZENBOOK)).toBe('Core Ultra 7 155H · 14" OLED · 75 Wh · 1.28 kg');
    expect(laptopKeyLine(LEGION)).toBe('Core i7-14650HX · RTX 4060 · 16" IPS · 80 Wh · 2.4 kg');
    expect(laptopKeyLine({})).toBe('');
  });

  it('picks the most distinctive fact for the band, in order of preference', () => {
    expect(laptopAutoHeadline(LEGION)).toBe('RTX 4060 graphics');
    expect(laptopAutoHeadline(ZENBOOK)).toBe('120Hz OLED');
    expect(laptopAutoHeadline({ display: { type: 'OLED', refreshRate: 60 } })).toBe('OLED display');
    expect(laptopAutoHeadline({ display: { type: 'IPS', refreshRate: 144 } })).toBe('144Hz display');
    expect(laptopAutoHeadline({ battery: { capacityWh: 99 } })).toBe('99 Wh battery');
    expect(laptopAutoHeadline({ build: { weightKg: 1.2 } })).toBe('1.2 kg light');
    expect(laptopAutoHeadline({ processor: { name: 'Apple M3' } })).toBe('M3');
    expect(laptopAutoHeadline({})).toBeNull();
  });
});

describe('laptopKeySpecs', () => {
  it('builds up to six tiles, in order, and leaves out tiles without data', () => {
    const tiles = laptopKeySpecs(ZENBOOK, ZENBOOK_VARIANTS);
    expect(tiles.map((tile) => tile.id)).toEqual(['processor', 'graphics', 'display', 'memory', 'battery', 'weight']);
    expect(tiles[0]).toMatchObject({ value: 'Core Ultra 7 155H', detail: '16 cores (6P + 8E + 2 LPE), 22 threads' });
    expect(tiles[1]).toMatchObject({ value: 'Arc Graphics', detail: 'Integrated' });
    expect(tiles[2]).toMatchObject({ value: '14"', detail: '120 Hz · OLED' });
    expect(tiles[3]).toMatchObject({ value: '16/32 GB', detail: '1 TB' });
    expect(tiles[4]).toMatchObject({ value: '75 Wh', detail: '65 W charger' });
    expect(tiles[5]).toMatchObject({ value: '1.28 kg', detail: '14.9 mm thick' });
    expect(laptopKeySpecs({}, []).length).toBe(0);
  });

  it('shows video memory for a discrete GPU and the claimed battery life without a charger figure', () => {
    const tiles = laptopKeySpecs({ ...LEGION, battery: { capacityWh: 80, claimedHours: 8 } }, []);
    expect(tiles.find((tile) => tile.id === 'graphics')).toMatchObject({
      value: 'RTX 4060',
      detail: '8 GB video memory',
    });
    expect(tiles.find((tile) => tile.id === 'battery')).toMatchObject({
      value: '80 Wh',
      detail: 'up to 8 hours claimed',
    });
    expect(tiles.find((tile) => tile.id === 'memory')).toBeUndefined();
  });
});

describe('buildLaptopSpecTable', () => {
  const groups = buildLaptopSpecTable({
    specs: { ...ZENBOOK, extras: [{ group: 'other', label: 'Security', value: 'TPM 2.0' }] },
    variants: ZENBOOK_VARIANTS,
    colors: [{ name: 'Ponder Blue', hex: '#2b3a55' }],
    launchDate: '2024-01-15T00:00:00.000Z',
  });
  const rows = (id: string): Record<string, string> =>
    Object.fromEntries((groups.find((group) => group.id === id)?.rows ?? []).map((row) => [row.label, row.value]));

  it('orders the groups as the spec sheet does and labels them', () => {
    expect(groups.map((group) => group.id)).toEqual([
      'launch',
      'processor',
      'graphics',
      'memory',
      'display',
      'battery',
      'ports',
      'input',
      'build',
      'software',
      'audio',
      'other',
    ]);
    expect(groups.find((group) => group.id === 'memory')?.label).toBe('Memory and storage');
  });

  it('formats every row with its unit and derives pixel density and dimensions', () => {
    expect(rows('launch')).toEqual({ 'Launch date': 'January 15, 2024' });
    expect(rows('processor')).toMatchObject({ 'Boost clock': '4.8 GHz', NPU: '11 TOPS' });
    expect(rows('memory')).toMatchObject({
      Configurations: 'Core Ultra 7 155H · 16 GB + 1 TB, Core Ultra 9 185H · 32 GB + 1 TB',
      'Maximum RAM': '32 GB',
      'Upgradeable RAM': 'No',
    });
    expect(rows('display')).toMatchObject({
      Size: '14 inches',
      'Pixel density': '243 ppi',
      'Refresh rate': '120 Hz',
      'Peak brightness': '600 nits',
      Touchscreen: 'Yes',
    });
    expect(rows('battery')).toMatchObject({
      Capacity: '75 Wh',
      Charger: '65 W',
      'Claimed battery life': 'Up to 15 hours',
      'USB-C charging': 'Yes',
    });
    expect(rows('ports')).toMatchObject({ 'USB-C': '2 × Thunderbolt 4', '3.5 mm jack': 'Yes' });
    expect(rows('build')).toMatchObject({
      Dimensions: '312.4 × 220.1 × 14.9 mm',
      Weight: '1.28 kg',
      Durability: 'MIL-STD-810H',
      Colours: 'Ponder Blue',
    });
    expect(rows('other')).toEqual({ Security: 'TPM 2.0' });
  });

  it('shows the thickness alone when the footprint is unknown, and drops empty groups', () => {
    const slim = buildLaptopSpecTable({ specs: LEGION, variants: [], colors: [], launchDate: null });
    expect(slim.map((group) => group.id)).toEqual(['processor', 'graphics', 'memory', 'display', 'battery', 'build']);
    expect(Object.fromEntries(slim[slim.length - 1]!.rows.map((row) => [row.label, row.value]))).toEqual({
      Thickness: '25.2 mm',
      Weight: '2.4 kg',
    });
  });
});

describe('scores, titles and descriptions', () => {
  it('lists the filled laptop sub-scores in order, keyboard included', () => {
    expect(laptopSubScoreList({ keyboard: 8, design: 9.1, value: 7 })).toEqual([
      { key: 'design', label: 'Design', value: 9.1 },
      { key: 'keyboard', label: 'Keyboard and trackpad', value: 8 },
      { key: 'value', label: 'Value', value: 7 },
    ]);
  });

  it('writes the title and description from the spec sheet unless the admin did', () => {
    expect(laptopTitle({ name: 'Dell XPS 13', priceFrom: 139990, priceUpdatedAt: null })).toBe(
      'Dell XPS 13 Price in India, Specs & Review',
    );
    expect(laptopTitle({ name: 'Dell XPS 13', priceFrom: null, priceUpdatedAt: null })).toBe(
      'Dell XPS 13 Specs & Review',
    );
    expect(laptopTitle({ name: 'Dell XPS 13', priceFrom: 1, priceUpdatedAt: null, metaTitle: ' Custom ' })).toBe(
      'Custom',
    );
    const description = laptopDescription({ name: 'ASUS Zenbook 14', specs: ZENBOOK, priceFrom: 129990, score: 8.6 });
    expect(description).toBe(
      'ASUS Zenbook 14 price in India starts at ₹1,29,990. Core Ultra 7 155H, 14" OLED, 75 Wh, 1.28 kg. Our verdict: 8.6/10.',
    );
    expect(laptopDescription({ name: 'X', specs: {}, priceFrom: null, score: null })).toBe('X full specifications.');
  });
});

describe('laptopQuickAnswers', () => {
  const answers = laptopQuickAnswers({
    name: 'ASUS Zenbook 14 OLED',
    brand: 'ASUS',
    specs: ZENBOOK,
    variants: ZENBOOK_VARIANTS,
    priceFrom: 129990,
    launchDate: '2024-01-15T00:00:00.000Z',
    now: NOW,
  });
  const answer = (start: string): string | undefined => answers.find((a) => a.question.startsWith(start))?.answer;

  it('answers price, processor, graphics, display, battery, weight, RAM, ports and launch from the sheet alone', () => {
    expect(answers.map((a) => a.question)).toEqual([
      'What is the price of the ASUS Zenbook 14 OLED in India?',
      'Which processor does the ASUS Zenbook 14 OLED use?',
      'Does the ASUS Zenbook 14 OLED have a dedicated graphics card?',
      'How big is the ASUS Zenbook 14 OLED screen?',
      'How long does the ASUS Zenbook 14 OLED battery last?',
      'How much does the ASUS Zenbook 14 OLED weigh?',
      'Can you upgrade the RAM in the ASUS Zenbook 14 OLED?',
      'What ports does the ASUS Zenbook 14 OLED have?',
      'When was the ASUS Zenbook 14 OLED launched?',
    ]);
    expect(answer('What is the price')).toBe(
      'The ASUS Zenbook 14 OLED launched in India at ₹1,29,990 for the Core Ultra 7 155H · 16 GB + 1 TB model. The Core Ultra 9 185H · 32 GB + 1 TB model costs ₹1,49,990.',
    );
    expect(answer('Which processor')).toBe(
      'It runs on the Intel Core Ultra 7 155H with 16 cores (6P + 8E + 2 LPE), 22 threads.',
    );
    expect(answer('Does the')).toBe('No. It uses the integrated Intel Arc Graphics.');
    expect(answer('How big')).toBe('It has a 14-inch display (OLED, 2880 × 1800 resolution, up to 120 Hz).');
    expect(answer('How long')).toBe('ASUS claims up to 15 hours from its 75 Wh battery.');
    expect(answer('How much')).toBe('It weighs 1.28 kg and is 14.9 mm thick.');
    expect(answer('Can you')).toBe(
      'No. The RAM cannot be changed after purchase, so choose the configuration you need (up to 32 GB).',
    );
    expect(answer('What ports')).toBe('2 × Thunderbolt 4, 1 × USB-A 3.2 Gen 1, HDMI 2.1 and a 3.5 mm headphone jack.');
    expect(answer('When was')).toBe('It launched on January 15, 2024.');
  });

  it('describes a dedicated GPU, a battery without a claim, upgradeable RAM and an announced laptop', () => {
    const upcoming = laptopQuickAnswers({
      name: 'Lenovo Legion 5i',
      brand: 'Lenovo',
      specs: { ...LEGION, battery: { capacityWh: 80, chargerW: 230, usbCCharging: true } },
      variants: [{ graphics: 'RTX 4060', ramGb: 16, storageGb: 1024, price: 149990 }],
      priceFrom: 149990,
      launchDate: '2027-04-02T00:00:00.000Z',
      now: NOW,
    });
    const find = (start: string): string | undefined => upcoming.find((a) => a.question.startsWith(start))?.answer;
    expect(find('What is the price')).toBe(
      'The Lenovo Legion 5i is priced at ₹1,49,990 in India for the RTX 4060 · 16 GB + 1 TB model.',
    );
    expect(find('Does the')).toBe('Yes. It has the NVIDIA GeForce RTX 4060 Laptop GPU with 8 GB of video memory.');
    expect(find('How big is the Lenovo Legion 5i battery')).toBe(
      'It has a 80 Wh battery with a 230 W charger, and it charges over USB-C.',
    );
    expect(find('Can you')).toBe('Yes. The RAM can be upgraded up to 32 GB.');
    expect(find('When will')).toBe('It is set to launch on April 2, 2027.');
    expect(upcoming.some((a) => /launched/i.test(a.answer))).toBe(false);
  });

  it('answers nothing for an empty spec sheet', () => {
    expect(
      laptopQuickAnswers({
        name: 'X',
        brand: 'X',
        specs: {},
        variants: [],
        priceFrom: null,
        launchDate: null,
        now: NOW,
      }),
    ).toEqual([]);
  });
});
