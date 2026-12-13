/**
 * Laptop pages for the development / benchmark seed (ADR-021).
 *
 * Specifications are the makers' published launch specs; prices are Indian
 * launch prices. Scores, verdicts, pros, cons and review text are SAMPLE
 * editorial copy that shows every part of the template: write your own before
 * publishing anything like it. No retailer links are seeded (they would be
 * invented affiliate URLs), and no photos (the pages fall back to the drawn
 * laptop).
 *
 * Reader reviews are seeded only into a database on this machine: invented
 * customer reviews on a public site would be fake reviews.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { lowestPrice, toBrandSlug } from '../src/lib/devices/format';
import { laptopInputSchema } from '../src/lib/laptops/schema';

/** Raw admin input, validated through the same schema the admin form uses. */
const LAPTOPS = [
  {
    slug: 'apple-macbook-air-13-m3',
    brand: 'Apple',
    model: 'MacBook Air 13 (M3)',
    tagline: 'A fanless 13-inch laptop with an 18-hour battery claim and a Liquid Retina display.',
    published: true,
    launchDate: '2024-03-08',
    palette: 'graphite',
    specs: {
      processor: { name: 'Apple M3', cores: '8-core CPU (4 performance, 4 efficiency)', process: '3 nm', npuTops: 18 },
      graphics: { name: 'Apple M3 10-core GPU' },
      memory: { ramType: 'Unified memory', maxRamGb: 24, ramUpgradeable: false, storageType: 'SSD' },
      display: {
        sizeInches: 13.6,
        type: 'Liquid Retina IPS',
        resolution: '2560 × 1664',
        refreshRate: 60,
        peakBrightness: 500,
        aspectRatio: '16:10',
        colorGamut: 'P3 wide colour',
        touch: false,
      },
      battery: { capacityWh: 52.6, chargerW: 35, claimedHours: 18, usbCCharging: true },
      ports: {
        usbC: '2 × Thunderbolt / USB 4',
        headphoneJack: true,
        wifi: 'Wi-Fi 6E',
        bluetooth: '5.3',
        other: 'MagSafe 3 charging port',
      },
      input: {
        keyboard: 'Backlit Magic Keyboard with Touch ID',
        numpad: false,
        trackpad: 'Force Touch',
        fingerprint: true,
      },
      build: {
        widthMm: 304.1,
        depthMm: 215,
        thicknessMm: 11.3,
        weightKg: 1.24,
        materials: 'Recycled aluminium enclosure',
        formFactor: 'Clamshell',
      },
      software: { os: 'macOS Sonoma', warranty: '1 year limited warranty' },
      audio: {
        speakers: 'Four-speaker sound system with Spatial Audio',
        microphones: 'Three-mic array',
        webcam: '1080p FaceTime HD',
      },
    },
    variants: [
      { ramGb: 8, storageGb: 256, price: 114900 },
      { ramGb: 8, storageGb: 512, price: 134900 },
      { ramGb: 16, storageGb: 512, price: 154900 },
    ],
    colors: [
      { name: 'Midnight', hex: '#2e3642' },
      { name: 'Starlight', hex: '#e6dccb' },
      { name: 'Space Grey', hex: '#7d7e80' },
      { name: 'Silver', hex: '#d7d8da' },
    ],
    score: 8.9,
    subScores: { design: 9.3, display: 8.6, performance: 8.8, keyboard: 9.0, battery: 9.4, value: 7.6 },
    verdict:
      'Sample verdict: the default thin-and-light for most people. Silent, long-lasting and quick enough for everything short of heavy 3D work; the 8 GB base model is the one to skip.',
    pros: [
      'Fanless and silent',
      'Long battery life',
      'Excellent keyboard and trackpad',
      'Bright, colour-accurate display',
    ],
    cons: ['8 GB base configuration', '60 Hz display', 'Only two USB-C ports'],
    reviewHtml:
      '<h2>Design</h2><p>Sample review text. A flat aluminium slab with no fan, so it stays silent under load.</p><h2>Performance</h2><p>The M3 handles office work, photo editing and light video with headroom; sustained heavy work is where the Pro models pull ahead.</p><h2>Battery</h2><p>A 52.6 Wh cell that the maker rates at up to 18 hours of video playback.</p>',
  },
  {
    slug: 'dell-xps-13-9345',
    brand: 'Dell',
    model: 'XPS 13 9345',
    tagline: 'The Snapdragon X Elite XPS: a 13.4-inch frame built for battery life.',
    published: true,
    launchDate: '2024-06-18',
    palette: 'navy',
    headline: 'Snapdragon X Elite',
    specs: {
      processor: {
        name: 'Qualcomm Snapdragon X Elite X1E-80-100',
        cores: '12 cores',
        boostGhz: 4.0,
        process: '4 nm',
        npuTops: 45,
      },
      graphics: { name: 'Qualcomm Adreno GPU' },
      memory: {
        ramType: 'LPDDR5X-8448',
        maxRamGb: 64,
        ramUpgradeable: false,
        storageType: 'PCIe 4.0 NVMe SSD',
        storageSlots: '1 × M.2 2230',
      },
      display: {
        sizeInches: 13.4,
        type: 'IPS',
        resolution: '1920 × 1200',
        refreshRate: 120,
        peakBrightness: 500,
        aspectRatio: '16:10',
        colorGamut: '100% sRGB',
        touch: false,
      },
      battery: { capacityWh: 55, chargerW: 60, usbCCharging: true },
      ports: {
        usbC: '2 × USB4 (USB-C) with DisplayPort and Power Delivery',
        headphoneJack: false,
        wifi: 'Wi-Fi 7',
        bluetooth: '5.4',
      },
      input: {
        keyboard: 'Zero-lattice backlit keyboard with capacitive function row',
        numpad: false,
        trackpad: 'Seamless glass haptic trackpad',
        fingerprint: true,
        faceUnlock: true,
      },
      build: {
        widthMm: 295.3,
        depthMm: 199.1,
        thicknessMm: 15.3,
        weightKg: 1.19,
        materials: 'CNC machined aluminium, Gorilla Glass 3 palm rest',
        formFactor: 'Clamshell',
      },
      software: { os: 'Windows 11 Home (Arm)', warranty: '1 year premium support' },
      audio: { speakers: 'Quad speakers, 8 W total', microphones: 'Dual-array microphones', webcam: '1080p with IR' },
    },
    variants: [
      { ramGb: 16, storageGb: 512, price: 139990 },
      { ramGb: 32, storageGb: 1024, price: 169990 },
    ],
    colors: [
      { name: 'Platinum', hex: '#c9cbcd' },
      { name: 'Graphite', hex: '#3c3f44' },
    ],
    score: 8.2,
    subScores: { design: 9.0, display: 8.0, performance: 8.4, keyboard: 7.2, battery: 9.1, value: 7.0 },
    verdict:
      'Sample verdict: the most striking 13-inch Windows laptop, and one of the longest-lasting. The invisible trackpad and capacitive function row divide opinion, and two ports is tight.',
    pros: ['Outstanding battery life', 'Compact, rigid aluminium body', '120 Hz display option'],
    cons: ['Capacitive function row', 'Only two USB-C ports, no headphone jack', 'Arm app compatibility gaps'],
    reviewHtml: null,
  },
  {
    slug: 'asus-zenbook-14-oled-ux3405',
    brand: 'ASUS',
    model: 'Zenbook 14 OLED (UX3405)',
    tagline: 'A 14-inch 3K OLED laptop under 1.3 kg with a 75 Wh battery.',
    published: true,
    launchDate: '2024-01-15',
    palette: 'lilac',
    specs: {
      processor: {
        name: 'Intel Core Ultra 7 155H',
        cores: '16 cores (6P + 8E + 2 LPE), 22 threads',
        boostGhz: 4.8,
        npuTops: 11,
      },
      graphics: { name: 'Intel Arc Graphics' },
      memory: {
        ramType: 'LPDDR5X-7467',
        maxRamGb: 32,
        ramUpgradeable: false,
        storageType: 'PCIe 4.0 NVMe SSD',
        storageSlots: '1 × M.2 2280',
      },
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
        bluetooth: '5.3',
      },
      input: {
        keyboard: 'Backlit chiclet keyboard, 1.4 mm travel',
        numpad: false,
        trackpad: 'Glass trackpad with NumberPad',
        fingerprint: false,
        faceUnlock: true,
      },
      build: {
        widthMm: 312.4,
        depthMm: 220.1,
        thicknessMm: 14.9,
        weightKg: 1.28,
        materials: 'Aluminium lid and base',
        formFactor: 'Clamshell',
        durability: 'MIL-STD-810H',
      },
      software: { os: 'Windows 11 Home', preinstalled: 'Microsoft 365 Basic trial', warranty: '1 year onsite' },
      audio: {
        speakers: 'Harman Kardon stereo speakers, Dolby Atmos',
        microphones: 'Dual-array microphones',
        webcam: '1080p with IR',
        privacyShutter: false,
      },
    },
    variants: [
      { processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 },
      { processor: 'Core Ultra 9 185H', ramGb: 32, storageGb: 1024, price: 149990 },
    ],
    colors: [
      { name: 'Ponder Blue', hex: '#2b3a55' },
      { name: 'Foggy Silver', hex: '#c7cacf' },
    ],
    score: 8.6,
    subScores: { design: 8.8, display: 9.5, performance: 8.3, keyboard: 8.0, battery: 8.9, value: 8.4 },
    verdict:
      'Sample verdict: the best-value premium 14-inch of its year. The 3K 120 Hz OLED and the 75 Wh battery would be headline features on laptops costing far more.',
    pros: ['3K 120 Hz OLED display', '75 Wh battery', 'Full set of ports including HDMI', 'Light at 1.28 kg'],
    cons: ['Soldered RAM', 'Webcam has no privacy shutter', 'Glossy screen reflects in bright rooms'],
    reviewHtml:
      '<h2>Display</h2><p>Sample review text. A 2880 × 1800 OLED panel at 120 Hz with full DCI-P3 coverage; text and HDR video look superb, reflections are the trade-off.</p><h2>Battery</h2><p>The 75 Wh cell is large for the weight; the maker claims 15 hours and bundles a 65 W USB-C charger.</p>',
  },
  {
    slug: 'lenovo-legion-5i-gen-9',
    brand: 'Lenovo',
    model: 'Legion 5i Gen 9 (16-inch)',
    published: false,
    launchDate: '2024-04-02',
    palette: 'ember',
    specs: {
      processor: { name: 'Intel Core i7-14650HX', cores: '16 cores (8P + 8E), 24 threads', boostGhz: 5.2 },
      graphics: { name: 'NVIDIA GeForce RTX 4060 Laptop GPU', memoryGb: 8, tgpW: 140 },
      memory: {
        ramType: 'DDR5-5600',
        maxRamGb: 32,
        ramUpgradeable: true,
        storageType: 'PCIe 4.0 NVMe SSD',
        storageSlots: '2 × M.2 2280',
      },
      display: {
        sizeInches: 16,
        type: 'IPS',
        resolution: '2560 × 1600',
        refreshRate: 165,
        peakBrightness: 350,
        aspectRatio: '16:10',
        colorGamut: '100% sRGB',
      },
      battery: { capacityWh: 80, chargerW: 230, usbCCharging: true },
      ports: {
        usbC: '2 × USB-C (one Thunderbolt 4)',
        usbA: '3 × USB-A 3.2 Gen 1',
        hdmi: 'HDMI 2.1',
        ethernet: 'Gigabit Ethernet',
        headphoneJack: true,
        wifi: 'Wi-Fi 6E',
        bluetooth: '5.3',
      },
      input: {
        keyboard: 'Legion TrueStrike, 4-zone RGB backlight, 1.5 mm travel',
        numpad: true,
        trackpad: 'Mylar trackpad',
      },
      build: {
        widthMm: 363.8,
        depthMm: 261.7,
        thicknessMm: 25.2,
        weightKg: 2.4,
        materials: 'Aluminium lid, polymer base',
        formFactor: 'Clamshell',
      },
      software: { os: 'Windows 11 Home', warranty: '1 year onsite' },
      audio: {
        speakers: 'Stereo speakers, 2 W each, Nahimic audio',
        webcam: '1080p with e-shutter',
        privacyShutter: true,
      },
    },
    variants: [
      { graphics: 'RTX 4060', ramGb: 16, storageGb: 1024, price: 149990 },
      { graphics: 'RTX 4070', ramGb: 32, storageGb: 1024, price: 179990 },
    ],
    colors: [{ name: 'Luna Grey', hex: '#5d6168' }],
  },
] as const;

/** Approved, pending and rejected reader reviews, seeded only into a local database. */
const READER_REVIEWS: Record<string, { name: string; rating: number; title?: string; body: string; status: string }[]> =
  {
    'apple-macbook-air-13-m3': [
      {
        name: 'Nikhil',
        rating: 5,
        title: 'Silent and lasts two days',
        body: 'Sample review. No fan noise at all, and I charge it every other day with office work and video calls.',
        status: 'approved',
      },
      {
        name: 'Shreya M.',
        rating: 4,
        title: 'Get the 16 GB model',
        body: 'Sample review. The base 8 GB felt tight with many browser tabs and Lightroom open; otherwise a lovely machine.',
        status: 'approved',
      },
      {
        name: 'Farhan',
        rating: 5,
        body: 'Sample review. The keyboard and trackpad are the best I have used on a thin laptop, and the screen is bright outdoors.',
        status: 'approved',
      },
      {
        name: 'Devika',
        rating: 4,
        body: 'Sample review. Wish it had a 120 Hz screen and one more port, but battery life makes up for it.',
        status: 'approved',
      },
      {
        name: 'promo account',
        rating: 1,
        body: 'Sample rejected review: visit example dot com for cheap chargers, limited offer.',
        status: 'rejected',
      },
    ],
    'dell-xps-13-9345': [
      {
        name: 'Tanvi',
        rating: 4,
        title: 'Battery is the story',
        body: 'Sample review. Easily a full working day and more on Wi-Fi. The capacitive function keys took a week to get used to.',
        status: 'approved',
      },
      {
        name: 'Rahul K.',
        rating: 3,
        body: 'Sample review. Beautiful hardware, but one of my older apps does not run on Arm yet and there is no headphone jack.',
        status: 'approved',
      },
      {
        name: 'Aditi',
        rating: 5,
        body: 'Sample review waiting for moderation: the 120 Hz screen is smooth and the body feels carved from one block.',
        status: 'pending',
      },
    ],
    'asus-zenbook-14-oled-ux3405': [
      {
        name: 'Karan',
        rating: 5,
        title: 'That OLED screen',
        body: 'Sample review. Films look stunning and the 120 Hz makes scrolling smooth. Battery comfortably lasts a workday.',
        status: 'approved',
      },
      {
        name: 'Pooja S.',
        rating: 4,
        body: 'Sample review. Great value with a full set of ports. The glossy screen shows reflections near a window.',
        status: 'approved',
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

/** Upserts the sample laptops; returns how many reader reviews were written (0 unless the database is local). */
export async function seedLaptops(prisma: PrismaClient, now: number): Promise<{ laptops: number; reviews: number }> {
  let reviews = 0;
  for (const [index, raw] of LAPTOPS.entries()) {
    const input = laptopInputSchema.parse(raw);
    const slug = raw.slug;
    const published = input.published;
    const data = {
      kind: 'LAPTOP' as const,
      brand: input.brand,
      brandSlug: toBrandSlug(input.brand),
      model: input.model,
      tagline: input.tagline ?? null,
      published,
      publishedAt: published ? new Date(now - (index + 1) * 36 * 3600 * 1000) : null,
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
    const laptop = await prisma.phone.upsert({
      where: { slug },
      update: data,
      create: { ...data, slug },
      select: { id: true },
    });

    if (!isLocalDatabase()) continue;
    await prisma.phoneReview.deleteMany({ where: { phoneId: laptop.id } });
    const seeded = READER_REVIEWS[slug] ?? [];
    for (const [i, review] of seeded.entries()) {
      await prisma.phoneReview.create({
        data: {
          phoneId: laptop.id,
          name: review.name,
          rating: review.rating,
          title: review.title ?? null,
          body: review.body,
          status: review.status,
          createdAt: new Date(now - (i + 1) * 7 * 3600 * 1000),
        },
      });
      reviews += 1;
    }
  }
  return { laptops: LAPTOPS.length, reviews };
}
