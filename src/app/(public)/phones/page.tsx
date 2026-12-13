import type { Metadata } from 'next';
import PhoneListing from '@/components/phones/listing/PhoneListing';
import {
  PHONES_INTRO,
  PHONES_TITLE,
  phoneListItems,
  phonesCrumbs,
  phonesDescription,
} from '@/components/phones/listing/listing';
import { getPhoneBrands, getPublishedPhonesPage } from '@/lib/phones/data';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /phones: every published phone, newest launch first, 12 per page. Static,
 * regenerated hourly and on every admin edit (the `phones` cache tag).
 * Page 2 onwards lives at /phones/page/N.
 */
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const [{ total }, brands] = await Promise.all([getPublishedPhonesPage(1), getPhoneBrands()]);
  return {
    title: PHONES_TITLE,
    description: phonesDescription(total, brands),
    alternates: { canonical: '/phones' },
    openGraph: buildOpenGraph({ url: '/phones' }),
    // An empty listing is not worth indexing (it is also left out of the sitemap).
    ...(total === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function PhonesPage(): Promise<React.JSX.Element> {
  const [data, brands] = await Promise.all([getPublishedPhonesPage(1), getPhoneBrands()]);
  const crumbs = phonesCrumbs();

  return (
    <PhoneListing
      title={PHONES_TITLE}
      intro={PHONES_INTRO}
      crumbs={crumbs}
      phones={data.phones}
      brands={brands}
      gridLabel="All phones, newest first"
      pagination={{ currentPage: 1, totalPages: data.totalPages }}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: '/phones',
          name: PHONES_TITLE,
          description: phonesDescription(data.total, brands),
          items: phoneListItems(data.phones),
        }),
      ]}
    />
  );
}
