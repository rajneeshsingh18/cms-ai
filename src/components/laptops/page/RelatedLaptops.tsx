import Link from 'next/link';
import LaptopCard from '@/components/LaptopCard';
import type { LaptopSummary } from '@/lib/laptops/types';

/** Two columns, four from `lg` (LaptopCard's default sizes assume three from `sm`). */
const CARD_SIZES = '(min-width: 1216px) 280px, (min-width: 1024px) 24vw, 48vw';

/**
 * Other laptops to compare: same brand first, then the closest in price
 * (getRelatedLaptops). `now` is the page's clock, so the cards say "Launched"
 * or "Launching" exactly as the hero does.
 */
export default function RelatedLaptops({ laptops, now }: { laptops: LaptopSummary[]; now: number }): React.JSX.Element {
  return (
    <section id="related" aria-labelledby="related-heading" className="border-t border-hairline py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="related-heading" className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight">
          Similar laptops
        </h2>
        <Link
          href="/laptops"
          className="inline-flex h-11 items-center rounded-full border border-control px-5 font-semibold transition-colors hover:border-graphite"
        >
          All laptops
        </Link>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
        {laptops.map((laptop) => (
          <LaptopCard key={laptop.id} laptop={laptop} headingLevel="h3" sizes={CARD_SIZES} now={now} />
        ))}
      </div>
    </section>
  );
}
