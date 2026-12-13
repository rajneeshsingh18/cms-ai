import Image from 'next/image';
import { Smartphone } from 'lucide-react';
import HoverPrefetchLink from '@/components/HoverPrefetchLink';
import { THUMBNAIL_QUALITY } from '@/lib/image-loader';
import type { PostSummary } from '@/lib/posts';
import { cn } from '@/lib/utils';

type Variant = 'lead' | 'standard' | 'compact';

interface PostCardProps {
  post: PostSummary;
  /**
   * `lead`: the home page's opening story. `standard`: grids. `compact`: a
   * text-first row with a small thumbnail.
   */
  variant?: Variant;
  /** Only the first, above-the-fold story should be `priority` (it is the LCP element). */
  priority?: boolean;
  /** Matches the CSS layout so the browser picks the right srcset candidate. */
  sizes?: string;
  headingLevel?: 'h2' | 'h3';
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const DEFAULT_SIZES: Record<Variant, string> = {
  lead: '(min-width: 1216px) 680px, (min-width: 768px) 58vw, 100vw',
  standard: '(min-width: 1216px) 380px, (min-width: 640px) 50vw, 100vw',
  compact: '112px',
};

export function StoryMeta({ post, className }: { post: PostSummary; className?: string }): React.JSX.Element {
  return (
    <p className={cn('flex flex-wrap gap-x-3 gap-y-1 text-sm text-steel tabular-nums', className)}>
      <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
      <span>{post.readingMinutes} min read</span>
    </p>
  );
}

function StoryImage({
  post,
  sizes,
  priority,
  className,
}: {
  post: PostSummary;
  sizes: string;
  priority: boolean;
  className: string;
}): React.JSX.Element {
  return (
    <div className={cn('relative overflow-hidden bg-glass', className)}>
      {post.imageUrl ? (
        <Image
          src={post.imageUrl}
          alt=""
          fill
          sizes={sizes}
          quality={THUMBNAIL_QUALITY}
          priority={priority}
          // `priority` adds the preload but (in Next 15) not the hint; without it the preload is fetched at Low.
          fetchPriority={priority ? 'high' : undefined}
          className="object-cover"
        />
      ) : (
        // Posts without a featured image get a quiet device outline instead of an empty box.
        <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <Smartphone className="size-[28%] max-h-20 text-control/50" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}

/** Long product-listing titles ("Galaxy A55 5G (Awesome Iceblue, 8GB RAM…") need a smaller lead size. */
function leadTitleSize(title: string): string {
  if (title.length > 90) return 'text-[clamp(1.9rem,3.4vw,3rem)]';
  if (title.length > 55) return 'text-[clamp(2.2rem,4.4vw,3.75rem)]';
  return 'text-[clamp(2.5rem,5.6vw,4.75rem)]';
}

/**
 * Server component. A story is not a boxed card: the image carries the shape
 * (phone-display corner radius) and whitespace separates stories.
 *
 * The whole story is clickable through a stretched title link
 * (`after:inset-0`), so screen readers announce just the title. Keyboard
 * focus outlines the whole story via `has-[:focus-visible]`.
 */
export default function PostCard({
  post,
  variant = 'standard',
  priority = false,
  sizes,
  headingLevel: Heading = 'h2',
}: PostCardProps): React.JSX.Element {
  const topic = post.tags[0];
  const link = (
    <HoverPrefetchLink
      href={`/blog/${post.slug}`}
      className="decoration-badge underline-offset-[0.18em] group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
    >
      {post.title}
    </HoverPrefetchLink>
  );
  const focusRing =
    'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-graphite';

  if (variant === 'lead') {
    return (
      <article
        className={cn('group relative grid gap-6 rounded-screen md:grid-cols-12 md:items-center md:gap-10', focusRing)}
      >
        <StoryImage
          post={post}
          sizes={sizes ?? DEFAULT_SIZES.lead}
          priority={priority}
          className="aspect-[16/10] rounded-screen md:order-2 md:col-span-7"
        />
        <div className="md:col-span-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-graphite">
            <span className="size-2 rounded-full bg-badge" aria-hidden="true" />
            Latest
            {topic ? <span className="font-medium text-steel">{topic}</span> : null}
          </p>
          <Heading
            // Size first: tailwind-merge drops a `leading-*` that comes before a font-size class.
            className={cn(
              leadTitleSize(post.title),
              'mt-3 font-condensed leading-[0.98] font-extrabold tracking-tight text-balance decoration-[3px]',
            )}
          >
            {link}
          </Heading>
          {post.excerpt ? <p className="mt-4 line-clamp-3 text-lg text-pretty text-steel">{post.excerpt}</p> : null}
          <StoryMeta post={post} className="mt-4" />
          <span
            aria-hidden="true"
            className="mt-6 inline-flex h-11 items-center rounded-full bg-graphite px-5 font-semibold text-paper transition-colors group-hover:bg-badge"
          >
            Read article
          </span>
        </div>
      </article>
    );
  }

  if (variant === 'compact') {
    return (
      <article
        className={cn(
          'group relative grid grid-cols-[minmax(0,1fr)_5.5rem] items-start gap-4 rounded-xl py-5 sm:grid-cols-[minmax(0,1fr)_7rem]',
          focusRing,
        )}
      >
        <div className="min-w-0">
          {topic ? <p className="text-sm font-semibold text-graphite">{topic}</p> : null}
          <Heading className="mt-1 line-clamp-3 font-condensed text-xl leading-tight font-bold tracking-tight decoration-2">
            {link}
          </Heading>
          <StoryMeta post={post} className="mt-2" />
        </div>
        <StoryImage
          post={post}
          sizes={sizes ?? DEFAULT_SIZES.compact}
          priority={priority}
          className="aspect-square rounded-2xl"
        />
      </article>
    );
  }

  return (
    <article className={cn('group relative flex flex-col rounded-screen-sm', focusRing)}>
      <StoryImage
        post={post}
        sizes={sizes ?? DEFAULT_SIZES.standard}
        priority={priority}
        className="aspect-[16/10] rounded-screen-sm"
      />
      <div className="mt-4 min-w-0">
        {topic ? <p className="text-sm font-semibold text-graphite">{topic}</p> : null}
        <Heading className="mt-1.5 line-clamp-3 font-condensed text-[1.7rem] leading-[1.05] font-bold tracking-tight text-balance decoration-2">
          {link}
        </Heading>
        {post.excerpt ? <p className="mt-2 line-clamp-2 text-pretty text-steel">{post.excerpt}</p> : null}
        <StoryMeta post={post} className="mt-3" />
      </div>
    </article>
  );
}
