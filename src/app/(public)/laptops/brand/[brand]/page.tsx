import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import LaptopListing from '@/components/laptops/listing/LaptopListing';
import {
  laptopBrandCrumbs,
  laptopBrandDescription,
  laptopBrandTitle,
  laptopListItems,
} from '@/components/laptops/listing/listing';
import { getBrandLaptops, getLaptopBrands } from '@/lib/laptops/data';
import { laptopBrandPath } from '@/lib/laptops/seo';
import { breadcrumbJsonLd, buildOpenGraph, collectionPageJsonLd } from '@/lib/seo';

/**
 * /laptops/brand/[brand]: every published laptop of one brand, newest launch
 * first. Generated at build for each brand with a published laptop; a brand
 * with none is a 404.
 */
export const revalidate = 3600;
export const dynamicParams = true;

interface BrandPageProps {
  params: Promise<{ brand: string }>;
}

export async function generateStaticParams(): Promise<{ brand: string }[]> {
  const brands = await getLaptopBrands();
  return brands.map(({ brandSlug }) => ({ brand: brandSlug }));
}

export async function generateMetadata({ params }: BrandPageProps): Promise<Metadata> {
  const data = await getBrandLaptops((await params).brand);
  if (!data) return { title: 'Brand not found', robots: { index: false } };
  const path = laptopBrandPath(data.brandSlug);
  return {
    title: laptopBrandTitle(data.brand),
    description: laptopBrandDescription(data.brand, data.laptops),
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ url: path }),
  };
}

export default async function LaptopBrandPage({ params }: BrandPageProps): Promise<React.JSX.Element> {
  const [data, brands] = await Promise.all([getBrandLaptops((await params).brand), getLaptopBrands()]);
  if (!data) notFound();

  const crumbs = laptopBrandCrumbs(data.brand, data.brandSlug);
  const heading = `${data.brand} laptops`;
  const description = laptopBrandDescription(data.brand, data.laptops);

  return (
    <LaptopListing
      title={heading}
      intro={description}
      crumbs={crumbs}
      laptops={data.laptops}
      brands={brands}
      gridLabel={heading}
      currentBrand={data.brandSlug}
      jsonLd={[
        breadcrumbJsonLd(crumbs),
        collectionPageJsonLd({
          path: laptopBrandPath(data.brandSlug),
          name: heading,
          description,
          items: laptopListItems(data.laptops),
        }),
      ]}
    />
  );
}
