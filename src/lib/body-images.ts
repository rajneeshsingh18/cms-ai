import cloudinaryLoader, { isCloudinaryUrl } from './image-loader';

export interface ImageDimensions {
  width: number;
  height: number;
}

/** Every `src` of an <img> in a fragment of (already sanitised) HTML. */
export function extractImageSources(html: string): string[] {
  return [...html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)].map((match) => match[1] as string);
}

/**
 * Makes rich-text images responsive and layout-stable.
 *
 * Body images come from the editor, so they bypass next/image. Without this,
 * the baseline served a 3.1 MB original inside an article. For Cloudinary
 * images we add a CDN-resized `src`/`srcset`/`sizes`; for any image whose
 * real dimensions are known we add width/height so the browser reserves the
 * space before it loads (no layout shift, satisfies Lighthouse "unsized-images").
 */
export function optimizeBodyImages(
  html: string,
  dimensions: ReadonlyMap<string, ImageDimensions> = new Map(),
  maxWidth = 832,
): string {
  return html.replace(
    /<img\b([^>]*?)\ssrc="([^"]+)"([^>]*?)(\s*\/?)>/g,
    (tag, before: string, src: string, after: string, close: string) => {
      const attrs: string[] = [];
      let finalSrc = src;
      if (isCloudinaryUrl(src)) {
        const widths = [384, 640, maxWidth, maxWidth * 2];
        attrs.push(`srcset="${widths.map((w) => `${cloudinaryLoader({ src, width: w })} ${w}w`).join(', ')}"`);
        attrs.push(`sizes="(min-width: 896px) ${maxWidth}px, 100vw"`);
        finalSrc = cloudinaryLoader({ src, width: maxWidth });
      }
      const size = dimensions.get(src);
      const hasSize = /\swidth="/.test(before + after) && /\sheight="/.test(before + after);
      if (size && !hasSize) attrs.push(`width="${size.width}" height="${size.height}"`);
      if (attrs.length === 0 && finalSrc === src) return tag;
      return `<img${before} src="${finalSrc}" ${attrs.join(' ')}${after}${close}>`;
    },
  );
}
