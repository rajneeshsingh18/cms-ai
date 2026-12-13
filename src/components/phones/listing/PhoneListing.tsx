import Link from 'next/link';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import PaginationControls from '@/components/PaginationControls';
import PhoneCard from '@/components/PhoneCard';
import type { Crumb } from '@/lib/phones/seo';
import type { BrandWithCount, PhoneSummary } from '@/lib/phones/types';
import BrandChips from './BrandChips';
import { phonesPageHref } from './listing';

interface PhoneListingProps {
  title: string;
  intro: string;
  crumbs: Crumb[];
  phones: PhoneSummary[];
  brands: BrandWithCount[];
  /** Accessible name of the grid, e.g. "Samsung phones". */
  gridLabel: string;
  /** Slug of the brand hub on screen; leave it out on /phones and its archive pages. */
  currentBrand?: string;
  /** /phones pagination. Brand hubs are not paginated. */
  pagination?: { currentPage: number; totalPages: number };
  jsonLd: Record<string, unknown>[];
}

/**
 * Server component: the body of /phones, /phones/page/N and the brand hubs.
 * Breadcrumbs, H1 and intro, brand chips, then the cards: two columns on
 * phones, three from 640px, four from 1024px (PhoneCard's default `sizes`
 * matches). Cards are h2s: nothing else on the page sits between them and
 * the H1.
 */
export default function PhoneListing({
  title,
  intro,
  crumbs,
  phones,
  brands,
  gridLabel,
  currentBrand,
  pagination,
  jsonLd,
}: PhoneListingProps): React.JSX.Element {
  const total = brands.reduce((sum, brand) => sum + brand.count, 0);

  return (
    <div className="page-container pb-16">
      <JsonLd data={jsonLd} />
      <header className="border-b border-hairline pt-6 pb-8 md:pt-8 md:pb-10">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-6 font-condensed text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.98] font-extrabold tracking-tight text-balance text-graphite md:mt-8">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-pretty text-steel">{intro}</p>
        <BrandChips
          brands={brands}
          total={total}
          currentBrand={currentBrand}
          isFirstPage={!pagination || pagination.currentPage === 1}
          className="mt-6"
        />
      </header>

      {phones.length > 0 ? (
        <section
          aria-label={gridLabel}
          className="grid grid-cols-2 gap-x-4 gap-y-10 py-10 sm:grid-cols-3 sm:gap-x-6 md:py-14 lg:grid-cols-4 lg:gap-x-8"
        >
          {phones.map((phone, index) => (
            // The first row on a phone is two cards; their photos can be the LCP element.
            <PhoneCard key={phone.id} phone={phone} headingLevel="h2" priority={index < 2} />
          ))}
        </section>
      ) : (
        <section className="py-16">
          <h2 className="font-condensed text-3xl font-extrabold tracking-tight">No phones yet</h2>
          <p className="mt-2 max-w-md text-steel">
            Phone pages appear here as soon as they are published. Until then, read the{' '}
            <Link
              href="/"
              className="font-semibold text-graphite underline decoration-badge decoration-2 underline-offset-4"
            >
              latest stories
            </Link>
            .
          </p>
        </section>
      )}

      {pagination ? (
        <PaginationControls
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          hrefFor={phonesPageHref}
        />
      ) : null}
    </div>
  );
}
