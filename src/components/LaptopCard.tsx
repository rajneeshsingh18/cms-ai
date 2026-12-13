import Image from 'next/image';
import HoverPrefetchLink from '@/components/HoverPrefetchLink';
import LaptopIllustration from '@/components/LaptopIllustration';
import { THUMBNAIL_QUALITY } from '@/lib/image-loader';
import { formatInr, formatMonthYear, formatScore, launchVerb } from '@/lib/laptops/format';
import { laptopPath } from '@/lib/laptops/seo';
import type { LaptopSummary } from '@/lib/laptops/types';
import { paletteStyle } from '@/lib/phones/palettes';

interface LaptopCardProps {
  laptop: LaptopSummary;
  headingLevel?: 'h2' | 'h3';
  /** Matches the grid so the browser picks the right srcset candidate. */
  sizes?: string;
  /** Load the photo eagerly at high priority: only for the first row of a listing, where it can be the LCP element. */
  priority?: boolean;
  /** The clock for "Launched" versus "Launching" (ms since the epoch); pages pass their own reading. */
  now?: number;
}

/** Two columns on phones, three from 640px, four from 1024px. */
const DEFAULT_SIZES = '(min-width: 1216px) 280px, (min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw';

/**
 * Server component: one laptop in a grid (home strip, /laptops, brand hubs,
 * related laptops), on the laptop's poster colours, as PhoneCard is for
 * phones (ADR-021). The whole card is one stretched link, and deliberately
 * not an <article>: the home page's stories are its only articles.
 *
 * Keep it a server component: it may read the clock while rendering.
 */
export default function LaptopCard({
  laptop,
  headingLevel: Heading = 'h3',
  sizes,
  priority = false,
  now = Date.now(),
}: LaptopCardProps): React.JSX.Element {
  return (
    <div className="group relative flex flex-col rounded-screen-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-graphite">
      <div
        className="poster relative aspect-[4/5] overflow-hidden rounded-screen-sm bg-poster-paper"
        style={paletteStyle(laptop.palette)}
      >
        {laptop.imageUrl ? (
          <Image
            src={laptop.imageUrl}
            alt=""
            fill
            sizes={sizes ?? DEFAULT_SIZES}
            quality={THUMBNAIL_QUALITY}
            priority={priority}
            className="object-contain p-5 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center p-5">
            <LaptopIllustration
              colorHex={laptop.colorHex}
              className="h-auto w-full drop-shadow-xl transition-transform duration-500 ease-out group-hover:-translate-y-1"
            />
          </div>
        )}
        {laptop.score !== null ? (
          <p className="absolute top-3 left-3 grid size-12 place-items-center rounded-full bg-graphite text-base font-extrabold text-paper tabular-nums">
            <span aria-hidden="true">{formatScore(laptop.score)}</span>
            <span className="sr-only">Our score: {formatScore(laptop.score)} out of 10</span>
          </p>
        ) : null}
      </div>
      <div className="mt-3 min-w-0">
        {laptop.launchDate ? (
          <p className="text-sm text-steel">
            {launchVerb(laptop.launchDate, now)}{' '}
            <time dateTime={laptop.launchDate}>{formatMonthYear(laptop.launchDate)}</time>
          </p>
        ) : null}
        <Heading className="mt-0.5 font-condensed text-[1.45rem] leading-[1.08] font-bold tracking-tight text-balance decoration-2">
          <HoverPrefetchLink
            href={laptopPath(laptop.slug)}
            className="decoration-badge underline-offset-[0.18em] group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {laptop.name}
          </HoverPrefetchLink>
        </Heading>
        {laptop.keyLine ? <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-steel">{laptop.keyLine}</p> : null}
        {laptop.priceFrom !== null ? (
          <p className="mt-2 font-semibold text-graphite tabular-nums">From {formatInr(laptop.priceFrom)}</p>
        ) : null}
      </div>
    </div>
  );
}
