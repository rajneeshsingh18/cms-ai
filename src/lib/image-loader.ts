import type { ImageLoaderProps } from 'next/image';

/**
 * next/image loader that hands resizing and format negotiation to Cloudinary.
 *
 * ADR-004: images are resized by Cloudinary's CDN (`f_auto` serves AVIF/WebP
 * per browser, `q_auto` picks a perceptual quality, `c_limit` never upscales)
 * instead of the Next.js image optimizer. That keeps image CPU and bandwidth
 * off the app server, avoids Vercel image-optimization quotas, and caches each
 * width at Cloudinary's edge for every visitor.
 *
 * This file is bundled into client JavaScript (next.config `loaderFile`), so
 * it must stay tiny and dependency-free.
 */
const CLOUDINARY_UPLOAD = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(.+)$/;

/**
 * Pass as `quality` for thumbnails (post cards). It maps to Cloudinary's
 * content-aware `q_auto:eco`, measured 16–19 % smaller than `q_auto` on the
 * seed images, which matters because several cards download alongside the LCP
 * image. Listed in `images.qualities` in next.config.ts.
 */
export const THUMBNAIL_QUALITY = 50;

function qualityTransform(quality: number | undefined): string {
  if (quality === THUMBNAIL_QUALITY) return 'q_auto:eco';
  return quality ? `q_${quality}` : 'q_auto';
}

export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps): string {
  const match = CLOUDINARY_UPLOAD.exec(src);
  // Non-Cloudinary sources (files in /public, pasted URLs) are served as-is.
  if (!match) return src;
  const [, cloudName, assetPath] = match;
  const transforms = ['f_auto', 'c_limit', `w_${width}`, qualityTransform(quality)].join(',');
  return `https://res.cloudinary.com/${cloudName}/image/upload/${transforms}/${assetPath}`;
}

/** True when `src` can be resized by {@link cloudinaryLoader}. */
export function isCloudinaryUrl(src: string | null | undefined): src is string {
  return typeof src === 'string' && CLOUDINARY_UPLOAD.test(src);
}

/** A tiny, heavily blurred rendition used as a placeholder (≈300 bytes). */
export function cloudinaryBlurUrl(src: string): string | null {
  const match = CLOUDINARY_UPLOAD.exec(src);
  if (!match) return null;
  return `https://res.cloudinary.com/${match[1]}/image/upload/w_16,e_blur:200,q_30,f_jpg/${match[2]}`;
}

/** Cloudinary's metadata endpoint for an asset (returns JSON with width/height). */
export function cloudinaryInfoUrl(src: string): string | null {
  const match = CLOUDINARY_UPLOAD.exec(src);
  if (!match) return null;
  return `https://res.cloudinary.com/${match[1]}/image/upload/fl_getinfo/${match[2]}`;
}
