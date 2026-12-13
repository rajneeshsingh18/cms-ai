import Image from 'next/image';
import HoverPrefetchLink from '@/components/HoverPrefetchLink';
import PhoneIllustration from '@/components/PhoneIllustration';
import { THUMBNAIL_QUALITY } from '@/lib/image-loader';
import { formatInr, formatMonthYear, formatScore, launchVerb } from '@/lib/phones/format';
import { paletteStyle } from '@/lib/phones/palettes';
import { phonePath } from '@/lib/phones/seo';
import type { PhoneSummary } from '@/lib/phones/types';

interface PhoneCardProps {
  phone: PhoneSummary;
  headingLevel?: 'h2' | 'h3';
  /** Matches the grid so the browser picks the right srcset candidate. */
  sizes?: string;
  /**
   * Load the photo eagerly at high priority. Only for cards in the first row of
   * a listing, where a photo can be the page's LCP element on a phone.
   */
  priority?: boolean;
  /**
   * The clock for "Launched" versus "Launching" (ms since the epoch). Pages
   * that say it elsewhere pass their own reading, so the card agrees with
   * them; otherwise the render time.
   */
  now?: number;
}

/** Two columns on phones, three from 640px, four from 1024px. */
const DEFAULT_SIZES = '(min-width: 1216px) 280px, (min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw';

/**
 * Server component: one phone in a grid (home strip, /phones, brand hubs,
 * related phones). The card sits on the phone's own poster colours. The
 * whole card is one stretched link, like PostCard, and deliberately not an
 * <article>: the home page's stories are its only articles.
 *
 * Keep it a server component: it may read the clock while rendering, which
 * in the browser could disagree with the server's HTML.
 */
export default function PhoneCard({
  phone,
  headingLevel: Heading = 'h3',
  sizes,
  priority = false,
  now = Date.now(),
}: PhoneCardProps): React.JSX.Element {
  return (
    <div className="group relative flex flex-col rounded-screen-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-graphite">
      <div
        className="poster relative aspect-[4/5] overflow-hidden rounded-screen-sm bg-poster-paper"
        style={paletteStyle(phone.palette)}
      >
        {phone.imageUrl ? (
          <Image
            src={phone.imageUrl}
            alt=""
            fill
            sizes={sizes ?? DEFAULT_SIZES}
            quality={THUMBNAIL_QUALITY}
            priority={priority}
            className="object-contain p-5 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <PhoneIllustration
            colorHex={phone.colorHex}
            lensCount={phone.rearLensCount}
            className="absolute inset-x-0 top-[8%] mx-auto h-[84%] w-auto drop-shadow-xl transition-transform duration-500 ease-out group-hover:-translate-y-1"
          />
        )}
        {phone.score !== null ? (
          <p className="absolute top-3 left-3 grid size-12 place-items-center rounded-full bg-graphite text-base font-extrabold text-paper tabular-nums">
            <span aria-hidden="true">{formatScore(phone.score)}</span>
            <span className="sr-only">Our score: {formatScore(phone.score)} out of 10</span>
          </p>
        ) : null}
      </div>
      <div className="mt-3 min-w-0">
        {phone.launchDate ? (
          <p className="text-sm text-steel">
            {launchVerb(phone.launchDate, now)}{' '}
            <time dateTime={phone.launchDate}>{formatMonthYear(phone.launchDate)}</time>
          </p>
        ) : null}
        <Heading className="mt-0.5 font-condensed text-[1.45rem] leading-[1.08] font-bold tracking-tight text-balance decoration-2">
          <HoverPrefetchLink
            href={phonePath(phone.slug)}
            className="decoration-badge underline-offset-[0.18em] group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {phone.name}
          </HoverPrefetchLink>
        </Heading>
        {phone.keyLine ? <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-steel">{phone.keyLine}</p> : null}
        {phone.priceFrom !== null ? (
          <p className="mt-2 font-semibold text-graphite tabular-nums">From {formatInr(phone.priceFrom)}</p>
        ) : null}
      </div>
    </div>
  );
}
