import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PhoneListing from '@/components/phones/listing/PhoneListing';
import { brandCrumbs, brandDescription, brandTitle, phoneListItems } from '@/components/phones/listing/listing';
import { getBrandPhones, getPhoneBrands } from '@/lib/phones/data';
import { brandPath } from '@/lib/phones/seo';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /phones/brand/[brand]: every published phone of one brand, newest launch
 * first. Generated at build for each brand with a published phone; a brand
 * with none is a 404.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface BrandPageProps {
  params: Promise<{ brand: string }>;
}

export async function generateStaticParams(): Promise<{ brand: string }[]> {
  const brands = await getPhoneBrands();
  return brands.map(({ brandSlug }) => ({ brand: brandSlug }));
}

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const data = await getBrandPhones((await params).brand);
  if (!data) return { title: 'Brand not found', robots: { index: false } };
  const path = brandPath(data.brandSlug);
  return {
    title: brandTitle(data.brand),
    description: brandDescription(data.brand, data.phones),
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ url: path }),
  };
}

export default async function BrandPage({ params }: BrandPageProps): Promise<React.JSX.Element> {
  const [data, brands] = await Promise.all([getBrandPhones((await params).brand), getPhoneBrands()]);
  if (!data) notFound();

  const crumbs = brandCrumbs(data.brand, data.brandSlug);
  const heading = `${data.brand} phones`;
  const description = brandDescription(data.brand, data.phones);

  return (
    <PhoneListing
      title={heading}
      intro={description}
      crumbs={crumbs}
      phones={data.phones}
      brands={brands}
      gridLabel={heading}
      currentBrand={data.brandSlug}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: brandPath(data.brandSlug),
          name: heading,
          description,
          items: phoneListItems(data.phones),
        }),
      ]}
    />
  );
}
