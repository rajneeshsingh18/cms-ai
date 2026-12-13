import { ImageResponse } from 'next/og';
import { laptopShareCard, shareCardElement } from '@/components/laptops/listing/share-card';
import { getLaptopBySlug, getPublishedLaptopEntries } from '@/lib/laptops/data';
import { DEFAULT_SHARE_IMAGE } from '@/lib/seo';

/**
 * Share card for /laptops/[slug] (1200×630 PNG): the laptop's poster colours,
 * brand and model, key specs, from-price and our score, with a drawn laptop.
 * Same contract as the phone card (ADR-019): generated at build and
 * regenerated like the page, and a slug with no published laptop gets a 307
 * to the site-wide card (returned, not thrown, so ISR keeps the cache tags).
 */
export const alt =
  'Specification card for this laptop: brand and model name, with key specs, the starting price and our score where known';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;

const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const entries = await getPublishedLaptopEntries();
  return entries.map(({ slug }) => ({ slug }));
}

export default async function LaptopOpengraphImage({ params }: { params: { slug: string } }): Promise<Response> {
  const laptop = await getLaptopBySlug(params.slug);
  if (!laptop) {
    return new Response(null, {
      status: 307,
      headers: { location: DEFAULT_SHARE_IMAGE.url, 'cache-control': CACHE_CONTROL },
    });
  }
  return new ImageResponse(shareCardElement(laptopShareCard(laptop)), {
    ...size,
    headers: { 'cache-control': CACHE_CONTROL },
  });
}
