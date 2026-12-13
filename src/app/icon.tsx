import { ImageResponse } from 'next/og';
import { siteConfig } from '@/lib/site';

/**
 * Favicon, generated once at build time as a ~1 KB PNG.
 *
 * Replaces the create-next-app `favicon.ico` (26 KB, multi-resolution), which
 * browsers fetch at High priority during page load, in competition with the
 * LCP image on mobile. `/favicon.ico` redirects here for clients that request
 * it without reading the <link rel="icon"> tag.
 */
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        background: '#16181b',
        color: '#ffffff',
        fontSize: 20,
        fontWeight: 800,
        borderRadius: 6,
      }}
    >
      {siteConfig.monogram}
      {/* Notification badge: the site's brand mark (docs/DESIGN_SYSTEM.md). */}
      <div
        style={{
          position: 'absolute',
          top: 2,
          right: 2,
          width: 9,
          height: 9,
          borderRadius: 9,
          background: '#d92d20',
        }}
      />
    </div>,
    size,
  );
}
