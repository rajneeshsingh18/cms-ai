import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import PostCard from '@/components/PostCard';
import { safeDecode } from '@/lib/content';
import { getPostsByTag, getTagsWithCounts } from '@/lib/posts';
import { buildOpenGraph } from '@/lib/seo';

/** Tag pages were dynamic (a database query per visit); they are now SSG + ISR like articles. */
export const revalidate = 3600;
export const dynamicParams = true;

interface TagPageProps {
  params: Promise<{ tagName: string }>;
}

export async function generateStaticParams(): Promise<{ tagName: string }[]> {
  const tags = await getTagsWithCounts();
  return tags.map((tag) => ({ tagName: tag.name }));
}

export async function generateMetadata({ params }: TagPageProps): Promise<Metadata> {
  const tagName = safeDecode((await params).tagName);
  const path = `/tags/${encodeURIComponent(tagName)}`;
  return {
    title: `${tagName}: reviews and news`,
    description: `Every story about ${tagName} on this blog, newest first.`,
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ url: path }),
  };
}

export default async function TagPage({ params }: TagPageProps): Promise<React.JSX.Element> {
  const tagName = safeDecode((await params).tagName);
  const posts = await getPostsByTag(tagName);
  // A tag with no published posts is not a page worth indexing.
  if (posts.length === 0) notFound();

  return (
    <div className="page-container pb-16">
      <PageHeader title={tagName}>
        <p className="mt-4 flex flex-wrap gap-x-4 text-steel">
          <span className="tabular-nums">
            {posts.length} {posts.length === 1 ? 'story' : 'stories'}, newest first
          </span>
          <Link
            href="/topic"
            className="font-semibold text-graphite underline decoration-badge decoration-2 underline-offset-4"
          >
            All topics
          </Link>
        </p>
      </PageHeader>
      <section
        aria-label={`Stories about ${tagName}`}
        className="grid grid-cols-1 gap-x-8 gap-y-12 py-10 sm:grid-cols-2 md:py-14 lg:grid-cols-3"
      >
        {posts.map((post, index) => (
          <PostCard key={post.id} post={post} priority={index === 0} />
        ))}
      </section>
    </div>
  );
}
