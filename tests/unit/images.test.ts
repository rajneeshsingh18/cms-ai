import { describe, expect, it } from 'vitest';
import { extractImageSources, optimizeBodyImages } from '@/lib/body-images';
import cloudinaryLoader, {
  THUMBNAIL_QUALITY,
  cloudinaryBlurUrl,
  cloudinaryInfoUrl,
  isCloudinaryUrl,
} from '@/lib/image-loader';

const SRC = 'https://res.cloudinary.com/demo/image/upload/v1700000000/blog/photo.jpg';

describe('cloudinaryLoader', () => {
  it('inserts resize + format transformations before the version segment', () => {
    expect(cloudinaryLoader({ src: SRC, width: 640 })).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,c_limit,w_640,q_auto/v1700000000/blog/photo.jpg',
    );
    expect(cloudinaryLoader({ src: SRC, width: 640, quality: 60 })).toContain('q_60');
  });
  it('maps the thumbnail preset to content-aware eco quality', () => {
    expect(cloudinaryLoader({ src: SRC, width: 750, quality: THUMBNAIL_QUALITY })).toContain(
      '/f_auto,c_limit,w_750,q_auto:eco/',
    );
  });
  it('returns other sources untouched', () => {
    expect(cloudinaryLoader({ src: '/avatar.png', width: 64 })).toBe('/avatar.png');
    expect(cloudinaryLoader({ src: 'https://example.com/a.jpg', width: 64 })).toBe('https://example.com/a.jpg');
  });
  it('builds blur and info URLs only for Cloudinary', () => {
    expect(isCloudinaryUrl(SRC)).toBe(true);
    expect(cloudinaryBlurUrl(SRC)).toContain('/w_16,e_blur:200,q_30,f_jpg/');
    expect(cloudinaryInfoUrl(SRC)).toContain('/fl_getinfo/');
    expect(cloudinaryBlurUrl('https://example.com/a.jpg')).toBeNull();
  });
});

describe('optimizeBodyImages', () => {
  it('adds srcset, sizes and intrinsic dimensions to Cloudinary images', () => {
    const html = `<p><img src="${SRC}" alt="A" loading="lazy" /></p>`;
    const out = optimizeBodyImages(html, new Map([[SRC, { width: 3000, height: 2000 }]]));
    expect(out).toContain('srcset="https://res.cloudinary.com/demo/image/upload/f_auto,c_limit,w_384,q_auto/');
    expect(out).toContain('sizes="(min-width: 896px) 832px, 100vw"');
    expect(out).toContain('width="3000" height="2000"');
    expect(out).toContain('alt="A"');
    expect(out).toContain('src="https://res.cloudinary.com/demo/image/upload/f_auto,c_limit,w_832,q_auto/');
  });
  it('adds dimensions to non-Cloudinary images when known, without rewriting src', () => {
    const src = 'https://example.com/a.png';
    const out = optimizeBodyImages(`<img src="${src}">`, new Map([[src, { width: 10, height: 5 }]]));
    expect(out).toBe(`<img src="${src}" width="10" height="5">`);
  });
  it('does not override existing dimensions', () => {
    const html = `<img src="${SRC}" width="1" height="1">`;
    expect(optimizeBodyImages(html, new Map([[SRC, { width: 3000, height: 2000 }]]))).not.toContain('3000');
  });
  it('extracts every image source', () => {
    expect(extractImageSources('<img src="a"><p>x</p><img alt="" src="b">')).toEqual(['a', 'b']);
  });
});
