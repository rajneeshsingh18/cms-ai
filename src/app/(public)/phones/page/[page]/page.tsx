import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import PhoneListing from '@/components/phones/listing/PhoneListing';
import {
  firstPosition,
  phoneListItems,
  phonesCrumbs,
  phonesPageHref,
  phonesPageSummary,
} from '@/components/phones/listing/listing';
import { parsePageNumber } from '@/lib/content';
import { getPhoneBrands, getPublishedPhonesPage, PHONES_PER_PAGE } from '@/lib/phones/data';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /phones/page/N for N ≥ 2. The first few pages are generated at build, the
 * rest on first request, then cached. /phones/page/1 redirects (308) to
 * /phones, and a zero-padded number to its plain URL.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface PhonesArchivePageProps {
  params: Promise<{ page: string }>;
}

const title = (page: number): string => `Mobile phones, page ${page}`;

export async function generateStaticParams(): Promise<{ page: string }[]> {
  const { totalPages } = await getPublishedPhonesPage(1);
  return Array.from({ length: Math.max(0, Math.min(totalPages, 5) - 1) }, (_, index) => ({
    page: String(index + 2),
  }));
}

export async function generateMetadata({ params }: PhonesArchivePageProps): Promise<Metadata> {
  const page = parsePageNumber((await params).page);
  if (!page || page === 1) return {};
  const { total } = await getPublishedPhonesPage(page);
  const path = phonesPageHref(page);
  return {
    title: title(page),
    description: phonesPageSummary(page, PHONES_PER_PAGE, total),
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ url: path }),
  };
}

export default async function PhonesArchivePage({ params }: PhonesArchivePageProps): Promise<React.JSX.Element> {
  const raw = (await params).page;
  const page = parsePageNumber(raw);
  if (!page) notFound();
  if (page === 1) permanentRedirect('/phones');
  if (raw !== String(page)) permanentRedirect(phonesPageHref(page));

  const [data, brands] = await Promise.all([getPublishedPhonesPage(page), getPhoneBrands()]);
  if (page > data.totalPages) notFound();

  const crumbs = phonesCrumbs(page);
  const summary = phonesPageSummary(page, PHONES_PER_PAGE, data.total);

  return (
    <PhoneListing
      title={title(page)}
      intro={summary}
      crumbs={crumbs}
      phones={data.phones}
      brands={brands}
      gridLabel={`Phones on page ${page}`}
      pagination={{ currentPage: page, totalPages: data.totalPages }}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: phonesPageHref(page),
          name: title(page),
          description: summary,
          items: phoneListItems(data.phones),
          startPosition: firstPosition(page, PHONES_PER_PAGE),
        }),
      ]}
    />
  );
}
