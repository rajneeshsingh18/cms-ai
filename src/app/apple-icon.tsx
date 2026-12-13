import { ImageResponse } from 'next/og';
import { siteConfig } from '@/lib/site';

/** Home-screen icon for iOS (180×180 PNG), generated at build time. */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon(): ImageResponse {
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
        fontSize: 110,
        fontWeight: 800,
      }}
    >
      {siteConfig.monogram}
      {/* Notification badge: the site's brand mark (docs/DESIGN_SYSTEM.md). */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          right: 18,
          width: 40,
          height: 40,
          borderRadius: 40,
          background: '#d92d20',
        }}
      />
    </div>,
    size,
  );
}
