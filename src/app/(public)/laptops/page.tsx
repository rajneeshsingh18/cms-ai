import type { Metadata } from 'next';
import LaptopListing from '@/components/laptops/listing/LaptopListing';
import {
  LAPTOPS_INTRO,
  LAPTOPS_TITLE,
  laptopListItems,
  laptopsCrumbs,
  laptopsDescription,
} from '@/components/laptops/listing/listing';
import { getLaptopBrands, getPublishedLaptopsPage } from '@/lib/laptops/data';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /laptops: every published laptop, newest launch first, 12 per page. Static,
 * regenerated hourly and on every admin edit (the `laptops` cache tag).
 * Page 2 onwards lives at /laptops/page/N (ADR-021).
 */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const [{ total }, brands] = await Promise.all([getPublishedLaptopsPage(1), getLaptopBrands()]);
  return {
    title: LAPTOPS_TITLE,
    description: laptopsDescription(total, brands),
    alternates: { canonical: '/laptops' },
    openGraph: buildOpenGraph({ url: '/laptops' }),
    // An empty listing is not worth indexing (it is also left out of the sitemap).
    ...(total === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function LaptopsPage(): Promise<React.JSX.Element> {
  const [data, brands] = await Promise.all([getPublishedLaptopsPage(1), getLaptopBrands()]);
  const crumbs = laptopsCrumbs();

  return (
    <LaptopListing
      title={LAPTOPS_TITLE}
      intro={LAPTOPS_INTRO}
      crumbs={crumbs}
      laptops={data.laptops}
      brands={brands}
      gridLabel="All laptops, newest first"
      pagination={{ currentPage: 1, totalPages: data.totalPages }}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: '/laptops',
          name: LAPTOPS_TITLE,
          description: laptopsDescription(data.total, brands),
          items: laptopListItems(data.laptops),
        }),
      ]}
    />
  );
}
