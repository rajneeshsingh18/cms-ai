/**
 * Deterministic development / benchmark seed.
 *
 * Why deterministic: the performance report compares "before" and "after"
 * builds, which is only meaningful when both render the exact same content.
 * Every run upserts the same 24 posts (22 published, 2 drafts) and 8 tags,
 * 4 phones (3 published, 1 draft; see seed-phones.ts) and 4 laptops (3
 * published, 1 draft; see seed-laptops.ts).
 *
 * Images point at Cloudinary's public `demo` cloud so image optimisation is
 * exercised against real, large (100 KB – 3 MB) originals.
 *
 * Usage:  npm run db:seed          (uses DATABASE_URL)
 * Never run this against production: it overwrites posts with matching slugs.
 */
import { PrismaClient } from '@prisma/client';
import { seedLaptops } from './seed-laptops';
import { seedPhones } from './seed-phones';

const prisma = new PrismaClient();

const CLOUDINARY = 'https://res.cloudinary.com/demo/image/upload';
const IMAGES = [
  'cld-sample.jpg',
  'cld-sample-2.jpg',
  'cld-sample-3.jpg',
  'cld-sample-4.jpg',
  'cld-sample-5.jpg',
  'samples/landscapes/nature-mountains.jpg',
  'samples/landscapes/beach-boat.jpg',
  'samples/landscapes/girl-urban-view.jpg',
  'samples/landscapes/architecture-signs.jpg',
  'samples/food/spices.jpg',
  'samples/people/kitchen-bar.jpg',
  'samples/people/bicycle.jpg',
  'samples/animals/three-dogs.jpg',
  'samples/ecommerce/leather-bag-gray.jpg',
  'samples/imagecon-group.jpg',
] as const;

const TAGS = ['nextjs', 'react', 'performance', 'ai', 'databases', 'devops', 'security', 'reviews'] as const;

const TITLES = [
  'Shipping a Next.js Blog That Scores 100 on Lighthouse',
  'React Server Components Without the Hype',
  'What Actually Moves LCP on Mobile',
  'Prompting Gemini for Long-Form Articles That Read Like a Human Wrote Them',
  'Postgres Indexes Every Blog Needs',
  'Zero-Downtime Deploys on Vercel and Fly.io',
  'A Practical Content Security Policy for Next.js',
  'Hands-On Review: Five Budget Mechanical Keyboards',
  'Incremental Static Regeneration, Explained With Diagrams',
  'Why Your Hydration Is Slow (and How to Fix It)',
  'Image Pipelines: AVIF, WebP and the Cost of Getting It Wrong',
  'Using AI to Draft, Humans to Edit: A Workflow',
  'Prisma in Serverless: Connection Pooling That Works',
  'GitHub Actions for Frontend Teams',
  'Sanitising Rich Text Without Breaking Your Editor',
  'Review: The Best Noise-Cancelling Headphones Under $200',
  'Font Loading Strategies That Do Not Shift Your Layout',
  'Edge vs Node Runtimes: Choosing Per Route',
  'Rate Limiting Server Actions',
  'Designing a Tag Taxonomy That Scales',
  'Observability for Small Teams',
  'Core Web Vitals in 2026: What Changed',
  'Draft: Notes on Streaming SSR',
  'Draft: Comparing Headless CMS Options',
] as const;

/** Small deterministic PRNG so content is identical across runs. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SENTENCES = [
  'Performance is a feature, and like every feature it needs an owner, a budget and a test.',
  'The fastest request is the one the browser never has to make.',
  'Most regressions do not arrive in one dramatic commit; they accumulate a few kilobytes at a time.',
  'Measure on a mid-range phone over a throttled connection, because that is what your readers use.',
  'Static generation moves work from every request to a single build step, which is almost always a good trade.',
  'Caching is easy; invalidation is where the real engineering happens.',
  'Every third-party script is a dependency you do not control and cannot fully audit.',
  'A good default beats a clever configuration that nobody remembers to maintain.',
  'Server components let you keep heavy libraries on the server, where bundle size does not matter to the reader.',
  'When in doubt, ship less JavaScript.',
  'Images are usually the largest bytes on a page, so they deserve the most attention.',
  'Accessibility and performance tend to improve together, because both reward simple, semantic markup.',
  'The database is rarely slow; the number of round trips usually is.',
  'Write the test that would have caught the last incident, then write the one that catches the next.',
  'Readers forgive a plain design far more readily than a slow one.',
  'Treat every input from the network as hostile until a schema says otherwise.',
];

function paragraph(rand: () => number, sentences = 5): string {
  const out: string[] = [];
  for (let i = 0; i < sentences; i += 1) {
    out.push(SENTENCES[Math.floor(rand() * SENTENCES.length)] as string);
  }
  return `<p>${out.join(' ')}</p>`;
}

/** Builds ~1,000 words of Tiptap-style HTML with headings, lists, code and an inline image. */
function articleHtml(index: number): string {
  const rand = mulberry32(index + 1);
  const parts: string[] = [paragraph(rand, 6), paragraph(rand, 6)];
  for (let section = 1; section <= 4; section += 1) {
    parts.push(`<h2>Section ${section}: key idea ${index + section}</h2>`);
    parts.push(paragraph(rand, 6), paragraph(rand, 5));
    if (section === 2) {
      parts.push(
        '<ul><li><strong>Budget</strong>: set a number and fail CI when you exceed it.</li>' +
          '<li><strong>Measure</strong>: use field data, not only lab scores.</li>' +
          '<li><strong>Iterate</strong>: fix the largest bottleneck first.</li></ul>',
      );
      const img = IMAGES[(index + 3) % IMAGES.length];
      parts.push(`<p><img src="${CLOUDINARY}/${img}" alt="Illustration for section ${section}"></p>`);
    }
    if (section === 3) {
      parts.push(
        '<pre><code>export const revalidate = 3600;\nexport async function generateStaticParams() {\n  return getAllSlugs();\n}</code></pre>',
      );
      parts.push(`<blockquote><p>${SENTENCES[index % SENTENCES.length]}</p></blockquote>`);
    }
  }
  parts.push('<h2>Conclusion</h2>', paragraph(rand, 6));
  return parts.join('\n');
}

async function main(): Promise<void> {
  for (const name of TAGS) {
    await prisma.tag.upsert({ where: { name }, update: {}, create: { name } });
  }

  const now = Date.UTC(2026, 10, 30, 9, 0, 0);
  for (const [index, title] of TITLES.entries()) {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
    const published = !title.startsWith('Draft:');
    // Every fifth post has no featured image, to exercise the fallback card.
    const imageUrl = index % 5 === 4 ? null : `${CLOUDINARY}/${IMAGES[index % IMAGES.length]}`;
    const tagNames = [TAGS[index % TAGS.length], TAGS[(index * 3 + 1) % TAGS.length]].filter(
      (value, i, all) => all.indexOf(value) === i,
    ) as string[];
    const data = {
      title,
      content: articleHtml(index),
      imageUrl,
      published,
      metaDescription: index % 2 === 0 ? `${title}: a practical guide with measurable results.` : null,
      createdAt: new Date(now - index * 36 * 3600 * 1000),
    };

    await prisma.post.upsert({
      where: { slug },
      update: { ...data, tags: { set: [], connect: tagNames.map((name) => ({ name })) } },
      create: { ...data, slug, tags: { connect: tagNames.map((name) => ({ name })) } },
    });
  }

  const phones = await seedPhones(prisma, now);
  const laptops = await seedLaptops(prisma, now);

  const counts = await Promise.all([prisma.post.count(), prisma.tag.count()]);
  console.log(
    `Seed complete: ${counts[0]} posts, ${counts[1]} tags, ${phones.phones} phones, ${laptops.laptops} laptops, ${
      phones.reviews + laptops.reviews
    } reader reviews.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
