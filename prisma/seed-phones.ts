/**
 * Phone pages for the development / benchmark seed (ADR-016).
 *
 * Specifications are the makers' published launch specs; prices are Indian
 * launch prices. Scores, verdicts, pros, cons and review text are SAMPLE
 * editorial copy that shows every part of the template: write your own before
 * publishing anything like it. No retailer links are seeded (they would be
 * invented affiliate URLs), and no photos (the pages fall back to the drawn
 * phone).
 *
 * Reader reviews are seeded only into a database on this machine: invented
 * customer reviews on a public site would be fake reviews.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { lowestPrice, toBrandSlug } from '../src/lib/phones/format';
import { phoneInputSchema } from '../src/lib/phones/schema';

const SAMSUNG_COLOURS = [
  { name: 'Phantom Black', hex: '#2b2b2e' },
  { name: 'Cream', hex: '#ede6d6' },
  { name: 'Green', hex: '#4f5d4a' },
  { name: 'Lavender', hex: '#cfc3e0' },
];

const S23_SOFTWARE = { os: 'Android 13, One UI 5.1', updates: '4 Android upgrades and 5 years of security updates' };
const S23_CONNECTIVITY = { network: '5G', wifi: 'Wi-Fi 6E', bluetooth: '5.3', nfc: true, usb: 'USB Type-C 3.2' };

/** Raw admin input, validated through the same schema the admin form uses. */
const PHONES = [
  {
    slug: 'samsung-galaxy-s23-ultra',
    brand: 'Samsung',
    model: 'Galaxy S23 Ultra',
    tagline: 'A 200 MP camera, a 10x periscope zoom and a built-in S Pen.',
    published: true,
    launchDate: '2023-02-01',
    palette: 'navy',
    specs: {
      display: {
        sizeInches: 6.8,
        type: 'Dynamic AMOLED 2X',
        resolution: '3088 × 1440',
        refreshRate: 120,
        peakBrightness: 1750,
        protection: 'Corning Gorilla Glass Victus 2',
      },
      performance: {
        chipset: 'Snapdragon 8 Gen 2 for Galaxy',
        cpu: 'Octa-core (1 × 3.36 GHz Cortex-X3, 2 × 2.8 GHz Cortex-A715, 2 × 2.8 GHz Cortex-A710, 3 × 2.0 GHz Cortex-A510)',
        gpu: 'Adreno 740',
        process: '4 nm',
      },
      cameras: [
        { role: 'main', megapixels: 200, aperture: 'f/1.7', features: 'OIS, laser AF' },
        { role: 'ultrawide', megapixels: 12, aperture: 'f/2.2' },
        { role: 'telephoto', megapixels: 10, aperture: 'f/2.4', zoom: '3x', features: 'OIS' },
        { role: 'periscope', megapixels: 10, aperture: 'f/4.9', zoom: '10x', features: 'OIS' },
        { role: 'front', megapixels: 12, aperture: 'f/2.2' },
      ],
      video: { rear: '8K at 30 fps, 4K at 60 fps', front: '4K at 60 fps' },
      battery: { capacityMah: 5000, wiredW: 45, wirelessW: 15, reverseW: 4.5 },
      build: {
        heightMm: 163.4,
        widthMm: 78.1,
        thicknessMm: 8.9,
        weightG: 234,
        materials: 'Gorilla Glass Victus 2 front and back, aluminium frame',
        ipRating: 'IP68',
      },
      software: S23_SOFTWARE,
      connectivity: S23_CONNECTIVITY,
      audio: { speakers: 'Stereo speakers', headphoneJack: false },
      sensors: 'Ultrasonic in-display fingerprint, accelerometer, barometer, gyroscope, geomagnetic, proximity, light',
      extras: [{ group: 'other', label: 'Stylus', value: 'Built-in S Pen' }],
    },
    variants: [
      { ramGb: 12, storageGb: 256, price: 124999 },
      { ramGb: 12, storageGb: 512, price: 134999 },
      { ramGb: 12, storageGb: 1024, price: 154999 },
    ],
    colors: SAMSUNG_COLOURS,
    score: 8.8,
    subScores: { design: 8.5, display: 9.4, performance: 9.2, camera: 9.3, battery: 8.6, value: 7.4 },
    verdict:
      'Sample verdict: the most complete Android phone of its year on paper. The 10x periscope and the S Pen have no equal at this size, but it is heavy and the 1 TB model costs as much as a laptop.',
    pros: ['10x periscope telephoto', 'Bright 120 Hz QHD+ display', 'Built-in S Pen', '5,000 mAh battery'],
    cons: ['234 g and tall in the hand', '45 W charging is slow for the price', 'Expensive at higher storage'],
    reviewHtml:
      '<h2>Design</h2><p>Sample review text. A flat-sided glass and aluminium body with four separate rear lenses and an S Pen silo in the base.</p><h2>Cameras</h2><p>The 200 MP main camera bins pixels down to 12 MP by default; the two telephotos cover 3x and 10x optical framing.</p><h2>Battery</h2><p>A 5,000 mAh cell with 45 W wired and 15 W wireless charging.</p>',
  },
  {
    slug: 'samsung-galaxy-s23',
    brand: 'Samsung',
    model: 'Galaxy S23',
    tagline: 'The compact one: a 6.1-inch flagship that still gets a 3x telephoto.',
    published: true,
    launchDate: '2023-02-01',
    palette: 'lilac',
    specs: {
      display: {
        sizeInches: 6.1,
        type: 'Dynamic AMOLED 2X',
        resolution: '2340 × 1080',
        refreshRate: 120,
        peakBrightness: 1750,
        protection: 'Corning Gorilla Glass Victus 2',
      },
      performance: { chipset: 'Snapdragon 8 Gen 2 for Galaxy', gpu: 'Adreno 740', process: '4 nm' },
      cameras: [
        { role: 'main', megapixels: 50, aperture: 'f/1.8', features: 'OIS' },
        { role: 'ultrawide', megapixels: 12, aperture: 'f/2.2' },
        { role: 'telephoto', megapixels: 10, aperture: 'f/2.4', zoom: '3x', features: 'OIS' },
        { role: 'front', megapixels: 12, aperture: 'f/2.2' },
      ],
      video: { rear: '8K at 30 fps, 4K at 60 fps', front: '4K at 60 fps' },
      battery: { capacityMah: 3900, wiredW: 25 },
      build: {
        heightMm: 146.3,
        widthMm: 70.9,
        thicknessMm: 7.6,
        weightG: 168,
        materials: 'Gorilla Glass Victus 2 front and back, aluminium frame',
        ipRating: 'IP68',
      },
      software: S23_SOFTWARE,
      connectivity: S23_CONNECTIVITY,
      audio: { speakers: 'Stereo speakers', headphoneJack: false },
    },
    variants: [
      { ramGb: 8, storageGb: 128, price: 74999 },
      { ramGb: 8, storageGb: 256, price: 79999 },
    ],
    colors: SAMSUNG_COLOURS,
    score: 8.3,
    subScores: { design: 8.8, display: 8.6, performance: 9.0, camera: 8.4, battery: 7.1, value: 7.9 },
    verdict:
      'Sample verdict: a rare small flagship with no compromise on the chip or the zoom camera. The 3,900 mAh battery is the trade-off.',
    pros: ['Small and light at 168 g', 'Same chip as the Ultra', '3x optical telephoto'],
    cons: ['3,900 mAh battery', '25 W charging'],
    reviewHtml: null,
  },
  {
    slug: 'google-pixel-9-pro',
    brand: 'Google',
    model: 'Pixel 9 Pro',
    tagline: 'Three 48–50 MP cameras, a 3,000-nit screen and seven years of updates.',
    published: true,
    launchDate: '2024-08-13',
    palette: 'forest',
    headline: '7 years of updates',
    specs: {
      display: {
        sizeInches: 6.3,
        type: 'LTPO OLED (Super Actua)',
        resolution: '2856 × 1280',
        refreshRate: 120,
        peakBrightness: 3000,
        protection: 'Corning Gorilla Glass Victus 2',
      },
      performance: {
        chipset: 'Google Tensor G4',
        cpu: 'Octa-core (1 × 3.1 GHz Cortex-X4, 3 × 2.6 GHz Cortex-A720, 4 × 1.92 GHz Cortex-A520)',
        gpu: 'Mali-G715',
        process: '4 nm',
      },
      cameras: [
        { role: 'main', megapixels: 50, aperture: 'f/1.68', features: 'OIS' },
        { role: 'ultrawide', megapixels: 48, aperture: 'f/1.7' },
        { role: 'telephoto', megapixels: 48, aperture: 'f/2.8', zoom: '5x', features: 'OIS' },
        { role: 'front', megapixels: 42, aperture: 'f/2.2' },
      ],
      video: { rear: '4K at 60 fps', front: '4K at 60 fps' },
      battery: { capacityMah: 4700, wiredW: 27, wirelessW: 21 },
      build: {
        heightMm: 152.8,
        widthMm: 72,
        thicknessMm: 8.5,
        weightG: 199,
        materials: 'Gorilla Glass Victus 2 front and back, aluminium frame',
        ipRating: 'IP68',
      },
      software: { os: 'Android 14', updates: '7 years of OS and security updates' },
      connectivity: { network: '5G', wifi: 'Wi-Fi 7', bluetooth: '5.3', nfc: true, usb: 'USB Type-C 3.2' },
      audio: { speakers: 'Stereo speakers', headphoneJack: false },
    },
    variants: [{ ramGb: 16, storageGb: 256, price: 109999 }],
    colors: [
      { name: 'Obsidian', hex: '#2f3133' },
      { name: 'Porcelain', hex: '#ece8e1' },
      { name: 'Hazel', hex: '#8e9690' },
      { name: 'Rose Quartz', hex: '#f1d2cc' },
    ],
    score: 8.6,
    subScores: { design: 8.7, display: 9.1, performance: 7.9, camera: 9.2, battery: 8.0, value: 8.1 },
    verdict:
      'Sample verdict: the best camera software in a pocketable size, backed by the longest update promise on Android. Tensor G4 runs warmer than its rivals.',
    pros: ['Seven years of updates', 'Very bright display', '5x telephoto at this size'],
    cons: ['Tensor G4 runs warm', 'Only one storage option in India'],
    reviewHtml: null,
  },
  {
    slug: 'oneplus-13',
    brand: 'OnePlus',
    model: '13',
    published: false,
    launchDate: '2025-01-07',
    palette: 'ember',
    specs: {
      display: { sizeInches: 6.82, type: 'LTPO AMOLED', resolution: '3168 × 1440', refreshRate: 120 },
      performance: { chipset: 'Snapdragon 8 Elite', process: '3 nm' },
      cameras: [
        { role: 'main', megapixels: 50, aperture: 'f/1.6', features: 'OIS' },
        { role: 'ultrawide', megapixels: 50, aperture: 'f/2.0' },
        { role: 'periscope', megapixels: 50, aperture: 'f/2.6', zoom: '3x', features: 'OIS' },
        { role: 'front', megapixels: 32, aperture: 'f/2.4' },
      ],
      battery: { capacityMah: 6000, wiredW: 100, wirelessW: 50 },
    },
    variants: [
      { ramGb: 12, storageGb: 256, price: 69999 },
      { ramGb: 16, storageGb: 512, price: 76999 },
      { ramGb: 24, storageGb: 1024, price: 89999 },
    ],
    colors: [{ name: 'Midnight Ocean', hex: '#1f2a44' }],
  },
] as const;

/** Approved, pending and rejected reader reviews, seeded only into a local database. */
const READER_REVIEWS: Record<string, { name: string; rating: number; title?: string; body: string; status: string }[]> =
  {
    'samsung-galaxy-s23-ultra': [
      {
        name: 'Aarav',
        rating: 5,
        title: 'Zoom is unreal',
        body: 'Sample review. The 10x camera gets usable shots at concerts from the back row. Battery lasts a full day with heavy use.',
        status: 'approved',
      },
      {
        name: 'Priya S.',
        rating: 4,
        title: 'Great but heavy',
        body: 'Sample review. Display and cameras are excellent. It is too heavy to hold one-handed for long, and it needs a case.',
        status: 'approved',
      },
      {
        name: 'Rohan',
        rating: 5,
        body: 'Sample review. Upgraded from an older Ultra; the S Pen and the main camera at night are the big improvements for me.',
        status: 'approved',
      },
      {
        name: 'Meera K.',
        rating: 4,
        title: 'Charging could be faster',
        body: 'Sample review. Everything is fast and smooth, but 45 W charging takes over an hour from empty.',
        status: 'approved',
      },
      {
        name: 'Vikram',
        rating: 3,
        body: 'Sample review. Very good phone, but at this price I expected a bigger jump over last year in battery life.',
        status: 'approved',
      },
      {
        name: 'Neha',
        rating: 5,
        title: 'Best screen I have used',
        body: 'Sample review. Outdoor visibility is excellent and the colours are accurate in the natural mode.',
        status: 'pending',
      },
      {
        name: 'spam bot',
        rating: 1,
        body: 'Sample rejected review: buy cheap followers at example dot com, limited time offer.',
        status: 'rejected',
      },
    ],
    'samsung-galaxy-s23': [
      {
        name: 'Ishaan',
        rating: 4,
        title: 'Perfect size',
        body: 'Sample review. Fits in every pocket and the chip never stutters. Battery needs a top-up by evening.',
        status: 'approved',
      },
      {
        name: 'Ananya',
        rating: 4,
        body: 'Sample review. Cameras are reliable in daylight and the 3x lens is great for portraits.',
        status: 'approved',
      },
      {
        name: 'Kabir',
        rating: 3,
        title: 'Battery anxiety',
        body: 'Sample review. Love the size, but I carry a power bank on long days with navigation running.',
        status: 'approved',
      },
    ],
    'google-pixel-9-pro': [
      {
        name: 'Diya',
        rating: 5,
        title: 'Photos look natural',
        body: 'Sample review. Skin tones and night shots are the best I have had on a phone. Updates for years sealed it.',
        status: 'approved',
      },
      {
        name: 'Arjun',
        rating: 4,
        body: 'Sample review. Camera and software are excellent, but it gets warm while gaming and on 5G.',
        status: 'approved',
      },
      {
        name: 'Sara',
        rating: 4,
        body: 'Sample review waiting for moderation: the screen is very bright outdoors.',
        status: 'pending',
      },
    ],
  };

function isLocalDatabase(): boolean {
  try {
    const host = new URL(process.env.DATABASE_URL ?? '').hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  } catch {
    return false;
  }
}

/** Upserts the sample phones; returns how many reader reviews were written (0 unless the database is local). */
export async function seedPhones(prisma: PrismaClient, now: number): Promise<{ phones: number; reviews: number }> {
  let reviews = 0;
  for (const [index, raw] of PHONES.entries()) {
    const input = phoneInputSchema.parse(raw);
    const slug = raw.slug;
    const published = input.published;
    const data = {
      brand: input.brand,
      brandSlug: toBrandSlug(input.brand),
      model: input.model,
      tagline: input.tagline ?? null,
      published,
      publishedAt: published ? new Date(now - index * 24 * 3600 * 1000) : null,
      launchDate: input.launchDate ?? null,
      imageUrl: input.imageUrl ?? null,
      imageAlt: input.imageAlt ?? null,
      palette: input.palette,
      headline: input.headline ?? null,
      specs: input.specs as Prisma.InputJsonObject,
      variants: input.variants as unknown as Prisma.InputJsonArray,
      colors: input.colors as unknown as Prisma.InputJsonArray,
      stores: input.stores as unknown as Prisma.InputJsonArray,
      priceFrom: lowestPrice(input.variants, input.stores),
      priceUpdatedAt: null,
      score: input.score ?? null,
      subScores: input.subScores as Prisma.InputJsonObject,
      verdict: input.verdict ?? null,
      pros: input.pros,
      cons: input.cons,
      reviewHtml: input.reviewHtml ?? null,
      reviewer: input.reviewer ?? null,
      metaTitle: input.metaTitle ?? null,
      metaDescription: input.metaDescription ?? null,
      ogImageUrl: input.ogImageUrl ?? null,
      noindex: input.noindex,
    };
    const phone = await prisma.phone.upsert({
      where: { slug },
      update: data,
      create: { ...data, slug },
      select: { id: true },
    });

    if (!isLocalDatabase()) continue;
    await prisma.phoneReview.deleteMany({ where: { phoneId: phone.id } });
    const seeded = READER_REVIEWS[slug] ?? [];
    for (const [i, review] of seeded.entries()) {
      await prisma.phoneReview.create({
        data: {
          phoneId: phone.id,
          name: review.name,
          rating: review.rating,
          title: review.title ?? null,
          body: review.body,
          status: review.status,
          createdAt: new Date(now - (i + 1) * 5 * 3600 * 1000),
        },
      });
      reviews += 1;
    }
  }
  return { phones: PHONES.length, reviews };
}
