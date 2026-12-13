import { getFeedPosts } from '@/lib/posts';
import { buildRssFeed } from '@/lib/seo';

/** RSS 2.0 feed of the 20 newest posts, statically generated and revalidated like the pages. */
export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const posts = await getFeedPosts(20);
  return new Response(buildRssFeed(posts), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
