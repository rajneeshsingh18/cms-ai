import type { MetadataRoute } from 'next';
import { laptopSitemapEntries } from '@/components/laptops/listing/sitemap';
import { latestDate, phoneSitemapEntries } from '@/components/phones/listing/sitemap';
import { LAPTOPS_PER_PAGE, getPublishedLaptopEntries } from '@/lib/laptops/data';
import { getPublishedPhoneEntries, PHONES_PER_PAGE } from '@/lib/phones/data';
import { getPublishedSlugs, getTagsWithCounts } from '@/lib/posts';
import { absoluteUrl, siteConfig } from '@/lib/site';

/**
 * Regenerated hourly and on every admin edit (shares the `posts`, `phones`
 * and `laptops` cache tags). Fixes from the original: it advertised `/tags` (the admin tag
 * manager) and omitted `/topic`, `/about` and paginated archives.
 *
 * Errors are not caught: a failed regeneration keeps serving the last good
 * sitemap, where an empty list would tell crawlers every page was gone.
 * (Missing phone tables already read as "no phones" in src/lib/phones/data.ts.)
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, tags, phones, laptops] = await Promise.all([
    getPublishedSlugs(),
    getTagsWithCounts(),
    getPublishedPhoneEntries(),
    getPublishedLaptopEntries(),
  ]);
  // The most recent edit of any post (the list is ordered by publish date, not by edit date).
  const newest = latestDate(posts.map((post) => post.updatedAt));
  const sinceNewest = newest ? { lastModified: newest } : {};
  const pages = Math.max(1, Math.ceil(posts.length / siteConfig.postsPerPage));

  return [
    { url: absoluteUrl('/'), ...sinceNewest, changeFrequency: 'daily', priority: 1 },
    { url: absoluteUrl('/topic'), ...sinceNewest, changeFrequency: 'weekly', priority: 0.5 },
    { url: absoluteUrl('/about'), changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.3 },
    {
      url: absoluteUrl('/terms'),
      lastModified: new Date(siteConfig.legalUpdated),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
    {
      url: absoluteUrl('/privacy'),
      lastModified: new Date(siteConfig.legalUpdated),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
    ...Array.from({ length: pages - 1 }, (_, index) => ({
      url: absoluteUrl(`/page/${index + 2}`),
      ...sinceNewest,
      changeFrequency: 'daily' as const,
      priority: 0.4,
    })),
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: new Date(post.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...tags.map((tag) => ({
      url: absoluteUrl(`/tags/${encodeURIComponent(tag.name)}`),
      ...sinceNewest,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
    ...phoneSitemapEntries(phones, PHONES_PER_PAGE),
    ...laptopSitemapEntries(laptops, LAPTOPS_PER_PAGE),
  ];
}
