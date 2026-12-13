import 'server-only';
import { unstable_cache } from 'next/cache';
import { extractImageSources, optimizeBodyImages, type ImageDimensions } from './body-images';
import { cloudinaryBlurUrl, cloudinaryInfoUrl } from './image-loader';
import { logger } from './logger';

/**
 * Server-side image metadata. Both lookups run only when a page is (re)built,
 * never per visitor, and are cached indefinitely: an uploaded Cloudinary asset
 * is immutable, so its size and placeholder never change.
 */

const FETCH_TIMEOUT_MS = 2_000;

const fetchDimensions = unstable_cache(
  async (src: string): Promise<ImageDimensions | null> => {
    const url = cloudinaryInfoUrl(src);
    if (!url) return null;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) return null;
      const info = (await response.json()) as { input?: { width?: number; height?: number } };
      const { width, height } = info.input ?? {};
      return width && height ? { width, height } : null;
    } catch (error) {
      logger.warn('image.dimensions_failed', { src, error });
      return null;
    }
  },
  ['cloudinary-dimensions-v1'],
  { revalidate: false },
);

const fetchBlurDataUrl = unstable_cache(
  async (src: string): Promise<string | null> => {
    const url = cloudinaryBlurUrl(src);
    if (!url) return null;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) return null;
      const bytes = Buffer.from(await response.arrayBuffer());
      // Guard against an unexpectedly large response bloating the HTML.
      if (bytes.length > 2_048) return null;
      return `data:image/jpeg;base64,${bytes.toString('base64')}`;
    } catch (error) {
      logger.warn('image.blur_failed', { src, error });
      return null;
    }
  },
  ['cloudinary-blur-v1'],
  { revalidate: false },
);

/** Base64 blur placeholder for next/image, or undefined for non-Cloudinary images. */
export async function getBlurDataUrl(src: string | null | undefined): Promise<string | undefined> {
  if (!src) return undefined;
  return (await fetchBlurDataUrl(src)) ?? undefined;
}

/** Adds responsive srcsets and intrinsic dimensions to every image in a post body. */
export async function prepareBodyImages(html: string): Promise<string> {
  const sources = [...new Set(extractImageSources(html))].slice(0, 30);
  const entries = await Promise.all(sources.map(async (src) => [src, await fetchDimensions(src)] as const));
  const dimensions = new Map(entries.filter((entry): entry is readonly [string, ImageDimensions] => entry[1] !== null));
  return optimizeBodyImages(html, dimensions);
}
