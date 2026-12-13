import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site';

/**
 * Admin routes are also `noindex` via X-Robots-Tag; listing them here saves crawl budget.
 * Search result pages are `noindex` and query the database per request, so crawlers skip them.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard',
          '/posts',
          '/tags$',
          '/settings',
          '/messages',
          '/sign-in',
          '/preview',
          '/search',
          '/api/',
        ],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
