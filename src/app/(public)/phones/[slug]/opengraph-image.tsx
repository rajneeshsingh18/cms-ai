import { ImageResponse } from 'next/og';
import { phoneShareCard, shareCardElement } from '@/components/phones/listing/share-card';
import { getPhoneBySlug, getPublishedPhoneEntries } from '@/lib/phones/data';
import { DEFAULT_SHARE_IMAGE } from '@/lib/seo';

/**
 * Share card for /phones/[slug] (1200×630 PNG): the phone's poster colours,
 * brand and model, key specs, from-price and our score, with a drawn phone.
 * It applies because phoneMetadata() sets no `images` key unless the admin
 * uploaded a custom share image.
 *
 * Next 15.5 passes this handler `params` as a plain object (it awaits
 * `ctx.params` itself in next-metadata-route-loader). Generated at build for
 * every published phone, then regenerated like the page (ISR). The
 * Cache-Control override replaces ImageResponse's default of a year,
 * immutable: the URL stays the same when the price or score changes.
 *
 * A slug with no published phone (unknown, draft or unpublished) gets a 307 to
 * the site-wide card, so a made-up URL costs a cached lookup, not a render.
 * The redirect is returned rather than thrown with redirect(): ISR caches a
 * thrown redirect with no cache tags and no expiry (served with a year's
 * s-maxage), so a phone published later would keep the site card. Returned,
 * it keeps this route's revalidate and the phone's cache tags, and publishing
 * the phone replaces it.
 */
export const alt =
  'Specification card for this phone: brand and model name, with key specs, the starting price and our score where known';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;

const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const entries = await getPublishedPhoneEntries();
  return entries.map(({ slug }) => ({ slug }));
}

export default async function PhoneOpengraphImage({ params }: { params: { slug: string } }): Promise<Response> {
  const phone = await getPhoneBySlug(params.slug);
  if (!phone) {
    return new Response(null, {
      status: 307,
      headers: { location: DEFAULT_SHARE_IMAGE.url, 'cache-control': CACHE_CONTROL },
    });
  }
  return new ImageResponse(shareCardElement(phoneShareCard(phone)), {
    ...size,
    headers: { 'cache-control': CACHE_CONTROL },
  });
}
