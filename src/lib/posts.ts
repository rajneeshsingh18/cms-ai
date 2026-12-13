import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import type { Prisma } from '@prisma/client';
import { buildExcerpt, countWords, htmlToText, readingMinutes } from './content';
import { prepareBodyImages } from './images';
import { prisma } from './prisma';
import { sanitizePostHtml } from './sanitize';
import { siteConfig } from './site';
import { addHeadingAnchors, type TocEntry } from './toc';

/**
 * Public read model + cache layer (ADR-003).
 *
 * Every public query goes through `unstable_cache` with tags, so pages are
 * served from the Next.js data/full-route cache and the database is only hit
 * when (a) the hourly ISR window lapses or (b) an admin edit calls
 * `revalidatePublicContent()`. Results are plain JSON (dates as ISO strings)
 * because the cache serialises values: returning Date objects would make cache
 * hits and misses return different types.
 *
 * Listing queries never send full post bodies to the client: cards get a
 * ~160-character excerpt computed here. The baseline serialised every card's
 * full HTML into the page payload (88 KB home page).
 */

export const CACHE_TAGS = {
  posts: 'posts',
  tags: 'tags',
  post: (slug: string): string => `post:${slug}`,
} as const;

export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  imageUrl: string | null;
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  tags: string[];
}

export interface PostDetail extends PostSummary {
  html: string;
  description: string;
  wordCount: number;
  /** Section headings (`<h2>`) with their anchor ids, for the table of contents. */
  toc: TocEntry[];
}

export interface PostPage {
  posts: PostSummary[];
  page: number;
  totalPages: number;
  totalPosts: number;
}

export interface TagWithCount {
  name: string;
  count: number;
}

const summarySelect = {
  id: true,
  slug: true,
  title: true,
  content: true,
  imageUrl: true,
  metaDescription: true,
  createdAt: true,
  updatedAt: true,
  tags: { select: { name: true }, orderBy: { name: 'asc' } },
} satisfies Prisma.PostSelect;

type SummaryRow = Prisma.PostGetPayload<{ select: typeof summarySelect }>;

function toSummary(row: SummaryRow): PostSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: buildExcerpt(row.content, row.metaDescription),
    imageUrl: row.imageUrl,
    publishedAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    readingMinutes: readingMinutes(countWords(htmlToText(row.content))),
    tags: row.tags.map((tag) => tag.name),
  };
}

const PUBLISHED = { published: true } satisfies Prisma.PostWhereInput;
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.PostOrderByWithRelationInput[];
const CACHE = { revalidate: siteConfig.revalidateSeconds };

/** One page of published posts, newest first. `page` is 1-based. */
export const getPublishedPostsPage = unstable_cache(
  async (page: number): Promise<PostPage> => {
    const take = siteConfig.postsPerPage;
    const [rows, totalPosts] = await Promise.all([
      prisma.post.findMany({
        where: PUBLISHED,
        orderBy: NEWEST_FIRST,
        skip: (page - 1) * take,
        take,
        select: summarySelect,
      }),
      prisma.post.count({ where: PUBLISHED }),
    ]);
    return { posts: rows.map(toSummary), page, totalPosts, totalPages: Math.max(1, Math.ceil(totalPosts / take)) };
  },
  ['published-posts-page-v1'],
  { ...CACHE, tags: [CACHE_TAGS.posts] },
);

/**
 * A single published post with sanitised, image-optimised HTML. Wrapped in
 * React `cache` so `generateMetadata` and the page share one lookup per request.
 */
export const getPostBySlug = cache((slug: string): Promise<PostDetail | null> =>
  unstable_cache(
    async (): Promise<PostDetail | null> => {
      const row = await prisma.post.findFirst({ where: { slug, ...PUBLISHED }, select: summarySelect });
      if (!row) return null;
      const text = htmlToText(row.content);
      const wordCount = countWords(text);
      const { html: anchored, toc } = addHeadingAnchors(
        sanitizePostHtml(row.content, { demoteH1: true, lazyImages: true }),
      );
      const html = await prepareBodyImages(anchored);
      return {
        ...toSummary(row),
        html,
        toc,
        wordCount,
        description: buildExcerpt(row.content, row.metaDescription, 158),
      };
    },
    ['post-by-slug-v2', slug],
    { ...CACHE, tags: [CACHE_TAGS.posts, CACHE_TAGS.post(slug)] },
  )(),
);

/** Slugs for generateStaticParams and the sitemap. */
export const getPublishedSlugs = unstable_cache(
  async (): Promise<{ slug: string; updatedAt: string }[]> => {
    const rows = await prisma.post.findMany({
      where: PUBLISHED,
      orderBy: NEWEST_FIRST,
      select: { slug: true, updatedAt: true },
    });
    return rows.map((row) => ({ slug: row.slug, updatedAt: row.updatedAt.toISOString() }));
  },
  ['published-slugs-v1'],
  { ...CACHE, tags: [CACHE_TAGS.posts] },
);

/** Tags that have at least one published post, most used first. */
export const getTagsWithCounts = unstable_cache(
  async (): Promise<TagWithCount[]> => {
    const rows = await prisma.tag.findMany({
      where: { posts: { some: PUBLISHED } },
      select: { name: true, _count: { select: { posts: { where: PUBLISHED } } } },
    });
    return rows
      .map((row) => ({ name: row.name, count: row._count.posts }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  },
  ['tags-with-counts-v1'],
  { ...CACHE, tags: [CACHE_TAGS.tags, CACHE_TAGS.posts] },
);

/** Published posts carrying a tag (bounded: tag pages are not paginated yet). */
export const getPostsByTag = unstable_cache(
  async (tagName: string): Promise<PostSummary[]> => {
    const rows = await prisma.post.findMany({
      where: { ...PUBLISHED, tags: { some: { name: tagName } } },
      orderBy: NEWEST_FIRST,
      take: 60,
      select: summarySelect,
    });
    return rows.map(toSummary);
  },
  ['posts-by-tag-v1'],
  { ...CACHE, tags: [CACHE_TAGS.posts, CACHE_TAGS.tags] },
);

/**
 * Case-insensitive search over published posts: title, meta description,
 * body and tag names. Title matches rank first, newest first within each
 * group. Deliberately not cached: every distinct query would become its own
 * cache entry. At this size (tens of posts) ILIKE is fast; past a few
 * thousand posts, move to a Postgres full-text index.
 */
export const searchPosts = cache(async (query: string): Promise<PostSummary[]> => {
  const contains = { contains: query, mode: 'insensitive' as const };
  const rows = await prisma.post.findMany({
    where: {
      ...PUBLISHED,
      OR: [
        { title: contains },
        { metaDescription: contains },
        { content: contains },
        { tags: { some: { name: contains } } },
      ],
    },
    orderBy: NEWEST_FIRST,
    take: 30,
    select: summarySelect,
  });
  const needle = query.toLowerCase();
  const inTitle = (post: PostSummary): number => (post.title.toLowerCase().includes(needle) ? 1 : 0);
  // Array.prototype.sort is stable, so newest-first order survives within each group.
  return rows.map(toSummary).sort((a, b) => inTitle(b) - inTitle(a));
});

/** Up to `limit` posts sharing a tag with the current one, topped up with the newest posts. */
export const getRelatedPosts = unstable_cache(
  async (slug: string, tagNames: string[], limit = 3): Promise<PostSummary[]> => {
    const related = tagNames.length
      ? await prisma.post.findMany({
          where: { ...PUBLISHED, slug: { not: slug }, tags: { some: { name: { in: tagNames } } } },
          orderBy: NEWEST_FIRST,
          take: limit,
          select: summarySelect,
        })
      : [];
    if (related.length < limit) {
      const exclude = [slug, ...related.map((post) => post.slug)];
      related.push(
        ...(await prisma.post.findMany({
          where: { ...PUBLISHED, slug: { notIn: exclude } },
          orderBy: NEWEST_FIRST,
          take: limit - related.length,
          select: summarySelect,
        })),
      );
    }
    return related.map(toSummary);
  },
  ['related-posts-v1'],
  { ...CACHE, tags: [CACHE_TAGS.posts] },
);

/** Newest posts with full sanitised HTML for the RSS feed. */
export const getFeedPosts = unstable_cache(
  async (limit = 20): Promise<Omit<PostDetail, 'toc'>[]> => {
    const rows = await prisma.post.findMany({
      where: PUBLISHED,
      orderBy: NEWEST_FIRST,
      take: limit,
      select: summarySelect,
    });
    return rows.map((row) => {
      const wordCount = countWords(htmlToText(row.content));
      return {
        ...toSummary(row),
        html: sanitizePostHtml(row.content, { demoteH1: true }),
        wordCount,
        description: buildExcerpt(row.content, row.metaDescription, 300),
      };
    });
  },
  ['feed-posts-v1'],
  { ...CACHE, tags: [CACHE_TAGS.posts] },
);
