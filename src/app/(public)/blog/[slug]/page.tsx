import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import PostCard from '@/components/PostCard';
import ShareLinks from '@/components/ShareLinks';
import TableOfContents from '@/components/TableOfContents';
import TopicChips from '@/components/TopicChips';
import { getBlurDataUrl } from '@/lib/images';
import { getPostBySlug, getPublishedSlugs, getRelatedPosts, getTagsWithCounts } from '@/lib/posts';
import { blogPostingJsonLd, breadcrumbJsonLd, buildOpenGraph } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

/**
 * Article page: SSG for every published slug at build, ISR afterwards.
 * New slugs render on first request (`dynamicParams`), then are cached.
 * Edits purge this page immediately via the `post:<slug>` cache tag; the
 * baseline sent `s-maxage=31536000` with no revalidation at all, so edits to
 * a published post never reached readers until the next deploy.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

const DAY_MS = 24 * 60 * 60 * 1000;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const slugs = await getPublishedSlugs();
  return slugs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Post not found', robots: { index: false } };

  const url = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    keywords: post.tags,
    openGraph: buildOpenGraph({
      url,
      title: post.title,
      description: post.description,
      images: post.imageUrl ? [{ url: post.imageUrl, alt: post.title }] : undefined,
      article: { publishedTime: post.publishedAt, modifiedTime: post.updatedAt, tags: post.tags },
    }),
    twitter: {
      card: post.imageUrl ? 'summary_large_image' : 'summary',
      title: post.title,
      description: post.description,
      ...(post.imageUrl ? { images: [post.imageUrl] } : {}),
    },
  };
}

export default async function PostPage({ params }: PostPageProps): Promise<React.JSX.Element> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const [related, blurDataURL, allTags] = await Promise.all([
    getRelatedPosts(post.slug, post.tags),
    getBlurDataUrl(post.imageUrl),
    getTagsWithCounts(),
  ]);

  const topic = post.tags[0];
  const wasUpdated = Date.parse(post.updatedAt) - Date.parse(post.publishedAt) > DAY_MS;
  // Only topics that have a public page (tags whose posts are all drafts 404).
  const counts = new Map(allTags.map((tag) => [tag.name, tag.count]));
  const postTopics = post.tags.flatMap((name) => {
    const count = counts.get(name);
    return count ? [{ name, count }] : [];
  });

  return (
    <div className="page-container pb-16">
      {/* CSS-only reading progress under the sticky header (globals.css). */}
      <div aria-hidden="true" className="reading-progress fixed inset-x-0 top-16 z-40 h-0.5 bg-badge" />
      <JsonLd
        data={[
          blogPostingJsonLd(post),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ]}
      />
      <article>
        <header className="pt-8 md:pt-12">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 text-sm text-steel">
              <li>
                <Link href="/" className="underline-offset-4 hover:text-graphite hover:underline">
                  Home
                </Link>
              </li>
              {topic ? (
                <>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link
                      href={`/tags/${encodeURIComponent(topic)}`}
                      prefetch={false}
                      className="font-semibold text-graphite underline-offset-4 hover:underline"
                    >
                      {topic}
                    </Link>
                  </li>
                </>
              ) : null}
            </ol>
          </nav>
          <h1 className="mt-4 max-w-[22ch] font-condensed text-[clamp(2.25rem,5.4vw,4.5rem)] leading-[0.98] font-extrabold tracking-tight text-balance text-graphite">
            {post.title}
          </h1>
          {post.description ? (
            <p className="mt-5 max-w-3xl text-xl leading-relaxed text-pretty text-steel">{post.description}</p>
          ) : null}
          <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-steel tabular-nums">
            <span>
              Published <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
            </span>
            {wasUpdated ? (
              <span>
                Updated <time dateTime={post.updatedAt}>{dateFormat.format(new Date(post.updatedAt))}</time>
              </span>
            ) : null}
            <span>{post.readingMinutes} min read</span>
          </p>
          {post.imageUrl && (
            // Fixed aspect ratio reserves the space before the image loads (CLS = 0).
            <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-screen bg-glass md:mt-10">
              <Image
                src={post.imageUrl}
                alt={post.title}
                fill
                priority
                fetchPriority="high"
                sizes="(min-width: 1216px) 1168px, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
                placeholder={blurDataURL ? 'blur' : 'empty'}
                blurDataURL={blurDataURL}
                className="object-cover"
              />
            </div>
          )}
        </header>

        <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
          <div>
            <TableOfContents entries={post.toc} />
          </div>
          <div className="min-w-0 max-w-[68ch]">
            {/* `post.html` is sanitised server-side (lib/sanitize.ts) before it is cached. */}
            <div className="prose prose-lg max-w-none prose-blog" dangerouslySetInnerHTML={{ __html: post.html }} />
            {postTopics.length > 0 ? (
              <section aria-label="Topics in this article" className="mt-12">
                <TopicChips tags={postTopics} />
              </section>
            ) : null}
            <ShareLinks title={post.title} url={absoluteUrl(`/blog/${post.slug}`)} />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <aside aria-labelledby="related-heading" className="mt-16 border-t border-hairline pt-10 md:mt-20 md:pt-14">
          <h2 id="related-heading" className="font-condensed text-4xl font-extrabold tracking-tight">
            Keep reading
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.id} post={item} headingLevel="h3" />
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
