import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import PhoneIllustration from '@/components/PhoneIllustration';
import { amazonStore } from '@/lib/phones/affiliate';
import { autoHeadline, formatInr, formatMonthYear, formatScore, launchVerb, scoreLabel } from '@/lib/phones/format';
import { paletteStyle } from '@/lib/phones/palettes';
import type { PhoneDetail } from '@/lib/phones/types';
import {
  bandFontSize,
  bubbleTier,
  cameraBubbles,
  heroPrice,
  nameFontSize,
  nameParts,
  ratingCountLabel,
  type CameraBubble,
} from './helpers';
import Stars from './Stars';

/** Photo widths: the phones area is about three quarters of the stage when bubbles sit beside it. */
const SIZES_WITH_BUBBLES = '(min-width: 1216px) 420px, (min-width: 768px) 35vw, 75vw';
const SIZES_ALONE = '(min-width: 1216px) 540px, (min-width: 768px) 45vw, 92vw';

const figure = 'mt-1 font-condensed text-[2rem] leading-none font-bold tracking-tight tabular-nums';

/**
 * The poster at the top of a phone page: the name set huge, a diagonal band
 * with the one headline feature, the phone (photo, or the generated drawing
 * front and back) and a bubble per rear camera. Static on purpose: no motion
 * attributes, so the H1 and the hero image are never animated or hidden.
 *
 * Mobile: copy, band, stage, stacked. From `md`: copy and band on the left,
 * the stage on the right, standing over the band, which runs edge to edge.
 *
 * With an Amazon store link, a "Check price on Amazon" button sits under the
 * price: the one affiliate call to action above the fold (affiliate.ts).
 */
export default function PhoneHero({ phone, now }: { phone: PhoneDetail; now: number }): React.JSX.Element {
  const { brand, model } = nameParts(phone.name, phone.brand);
  const headline = phone.headline?.trim() || autoHeadline(phone.specs);
  const price = heroPrice(phone);
  const amazon = amazonStore(phone.stores);
  const { stats } = phone.readerReviews;
  const bubbles = cameraBubbles(phone.specs);

  return (
    <section
      id="overview"
      aria-labelledby="overview-heading"
      className="poster relative overflow-hidden bg-poster-paper text-poster-ink [--focus-ring:var(--poster-ink)]"
      style={paletteStyle(phone.palette)}
    >
      <div className="page-container grid pt-8 pb-12 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr] md:gap-x-10 md:pt-14 md:pb-16 lg:gap-x-16">
        <div className="@container min-w-0 md:col-start-1 md:row-start-1">
          <h1 id="overview-heading" className="font-condensed font-extrabold tracking-tight">
            {brand ? (
              <>
                <span className="flex items-center gap-2.5 text-2xl leading-none font-bold text-poster-muted">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-poster-accent" />
                  {brand}
                </span>{' '}
              </>
            ) : null}
            <span
              className="mt-3 block leading-[0.9] text-balance break-words"
              style={{ fontSize: nameFontSize(model) }}
            >
              {model}
            </span>
          </h1>

          {phone.tagline ? (
            <p className="mt-5 max-w-[34ch] text-lg leading-snug text-pretty text-poster-muted md:text-xl">
              {phone.tagline}
            </p>
          ) : null}

          <span aria-hidden="true" className="mt-8 block h-[3px] w-12 bg-poster-accent" />
          <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-sm text-poster-muted">{price?.label ?? 'Price'}</dt>
              <dd className={figure}>{price ? `From ${formatInr(price.amount)}` : 'Not announced'}</dd>
            </div>
            {phone.launchDate ? (
              <div>
                <dt className="text-sm text-poster-muted">{launchVerb(phone.launchDate, now)}</dt>
                <dd className={figure}>
                  <time dateTime={phone.launchDate.slice(0, 10)}>{formatMonthYear(phone.launchDate)}</time>
                </dd>
              </div>
            ) : null}
          </dl>

          {amazon ? (
            <a
              href={amazon.url}
              target="_blank"
              rel="sponsored nofollow noopener"
              className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-poster-ink px-6 text-base font-semibold text-poster-paper transition-opacity hover:opacity-85"
            >
              Check price on Amazon
              <ArrowUpRight aria-hidden="true" strokeWidth={2} className="size-5" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}

          {phone.score !== null || stats.count > 0 ? (
            <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
              {phone.score !== null ? (
                <p className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-14 shrink-0 place-items-center rounded-full bg-poster-ink font-condensed text-[1.375rem] font-extrabold text-poster-paper tabular-nums"
                  >
                    {formatScore(phone.score)}
                  </span>
                  <span className="leading-tight">
                    <span className="sr-only">Our score: {formatScore(phone.score)} out of 10, </span>
                    <span className="block font-semibold">{scoreLabel(phone.score)}</span>
                    <span aria-hidden="true" className="block text-sm text-poster-muted">
                      Our score
                    </span>
                  </span>
                </p>
              ) : null}
              {stats.count > 0 ? (
                <a href="#reader-reviews" className="group inline-flex min-h-11 items-center gap-3 rounded-sm">
                  <Stars value={stats.average} className="text-[1.375rem]" />
                  <span className="leading-tight">
                    <span className="block font-semibold tabular-nums">
                      <span className="sr-only">Reader rating </span>
                      {stats.average.toFixed(1)}
                      <span className="sr-only"> out of 5,</span>
                    </span>
                    <span className="block text-sm text-poster-muted underline decoration-poster-accent decoration-2 underline-offset-4 group-hover:decoration-current">
                      {ratingCountLabel(stats.count)}
                    </span>
                  </span>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        {headline ? (
          <div className="@container relative mt-12 min-w-0 md:col-start-1 md:row-start-2 md:mt-14 md:mb-6">
            <p className="phone-band -rotate-[4deg] bg-poster-band py-3 md:py-4">
              <span
                className="block font-condensed leading-[0.92] font-extrabold tracking-tight text-balance text-poster-band-ink uppercase"
                style={{ fontSize: bandFontSize(headline) }}
              >
                {headline}
              </span>
            </p>
          </div>
        ) : null}

        <div className="@container relative z-10 mt-10 min-w-0 md:col-start-2 md:row-span-3 md:row-start-1 md:mt-0 md:self-center">
          <div className="flex items-center">
            <div className="relative aspect-[5/6] min-w-0 flex-1">
              {phone.imageUrl ? (
                <Image
                  src={phone.imageUrl}
                  alt={phone.imageAlt?.trim() || `${phone.name} front and back`}
                  fill
                  priority
                  fetchPriority="high"
                  sizes={bubbles.length > 0 ? SIZES_WITH_BUBBLES : SIZES_ALONE}
                  className="object-contain drop-shadow-2xl"
                />
              ) : (
                <>
                  <PhoneIllustration
                    view="back"
                    colorHex={phone.colorHex}
                    lensCount={phone.rearLensCount}
                    className="absolute top-0 left-[4%] h-[88%] w-auto drop-shadow-xl"
                  />
                  <PhoneIllustration
                    view="front"
                    colorHex={phone.colorHex}
                    className="absolute bottom-0 left-[40%] h-[78%] w-auto drop-shadow-2xl"
                  />
                </>
              )}
            </div>
            {bubbles.length > 0 ? <CameraBubbles bubbles={bubbles} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** "200MP Wide", "10MP Periscope 10x": one bubble per rear camera, sized in units of the stage. */
function CameraBubbles({ bubbles }: { bubbles: CameraBubble[] }): React.JSX.Element {
  const tier = bubbleTier(bubbles.length);
  return (
    <ul
      aria-label="Rear cameras"
      className={`relative z-10 -ml-[4cqi] shrink-0 ${
        tier.grid ? 'grid grid-cols-2 place-items-center gap-[2cqi]' : 'flex flex-col items-center gap-[2.5cqi]'
      }`}
    >
      {bubbles.map((bubble) => (
        <li
          key={bubble.key}
          className={`grid shrink-0 place-content-center rounded-full bg-poster-bubble p-[1.5cqi] text-center text-poster-bubble-ink shadow-lg ring-1 ring-poster-ink/10 ${
            bubble.primary ? tier.primary : tier.secondary
          } ${tier.grid ? (bubble.primary ? 'col-span-2' : '') : 'even:-translate-x-[3cqi]'}`}
        >
          <span
            className={`font-condensed leading-none font-extrabold tracking-tight tabular-nums ${
              bubble.primary ? tier.primaryNumber : tier.secondaryNumber
            }`}
          >
            {bubble.megapixels}
            <span className="text-[0.5em] font-bold">MP</span>
          </span>{' '}
          <span className="mt-[0.8cqi] font-condensed text-[length:max(0.75rem,3.2cqi)] leading-[1.1] font-semibold text-balance">
            {bubble.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
