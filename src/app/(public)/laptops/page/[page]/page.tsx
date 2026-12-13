import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import LaptopListing from '@/components/laptops/listing/LaptopListing';
import {
  firstPosition,
  laptopListItems,
  laptopsCrumbs,
  laptopsPageHref,
  laptopsPageSummary,
} from '@/components/laptops/listing/listing';
import { parsePageNumber } from '@/lib/content';
import { LAPTOPS_PER_PAGE, getLaptopBrands, getPublishedLaptopsPage } from '@/lib/laptops/data';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /laptops/page/N for N ≥ 2. The first few pages are generated at build, the
 * rest on first request, then cached. /laptops/page/1 redirects (308) to
 * /laptops, and a zero-padded number to its plain URL.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface LaptopsArchivePageProps {
  params: Promise<{ page: string }>;
}

const title = (page: number): string => `Laptops, page ${page}`;

export async function generateStaticParams(): Promise<{ page: string }[]> {
  const { totalPages } = await getPublishedLaptopsPage(1);
  return Array.from({ length: Math.max(0, Math.min(totalPages, 5) - 1) }, (_, index) => ({
    page: String(index + 2),
  }));
}

export async function generateMetadata({ params }: LaptopsArchivePageProps): Promise<Metadata> {
  const page = parsePageNumber((await params).page);
  if (!page || page === 1) return {};
  const { total } = await getPublishedLaptopsPage(page);
  const path = laptopsPageHref(page);
  return {
    title: title(page),
    description: laptopsPageSummary(page, LAPTOPS_PER_PAGE, total),
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ url: path }),
  };
}

export default async function LaptopsArchivePage({ params }: LaptopsArchivePageProps): Promise<React.JSX.Element> {
  const raw = (await params).page;
  const page = parsePageNumber(raw);
  if (!page) notFound();
  if (page === 1) permanentRedirect('/laptops');
  if (raw !== String(page)) permanentRedirect(laptopsPageHref(page));

  const [data, brands] = await Promise.all([getPublishedLaptopsPage(page), getLaptopBrands()]);
  if (page > data.totalPages) notFound();

  const crumbs = laptopsCrumbs(page);
  const summary = laptopsPageSummary(page, LAPTOPS_PER_PAGE, data.total);

  return (
    <LaptopListing
      title={title(page)}
      intro={summary}
      crumbs={crumbs}
      laptops={data.laptops}
      brands={brands}
      gridLabel={`Laptops on page ${page}`}
      pagination={{ currentPage: page, totalPages: data.totalPages }}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: laptopsPageHref(page),
          name: title(page),
          description: summary,
          items: laptopListItems(data.laptops),
          startPosition: firstPosition(page, LAPTOPS_PER_PAGE),
        }),
      ]}
    />
  );
}
