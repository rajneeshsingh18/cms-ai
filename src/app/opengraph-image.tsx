import { ImageResponse } from 'next/og';
import { siteConfig } from '@/lib/site';

/**
 * Default social-share image (1200×630), generated once at build time.
 * Articles with a featured image override it in their own metadata.
 * Colours follow the site's design tokens (docs/DESIGN_SYSTEM.md).
 */
export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        background: '#ffffff',
        color: '#16181b',
        borderBottom: '24px solid #16181b',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start' }}>
        <div style={{ fontSize: 96, fontWeight: 800, letterSpacing: -3 }}>{siteConfig.name}</div>
        <div
          style={{ width: 28, height: 28, borderRadius: 28, background: '#d92d20', marginLeft: 10, marginTop: 18 }}
        />
      </div>
      <div style={{ fontSize: 44, lineHeight: 1.25, maxWidth: 940, color: '#59616b' }}>{siteConfig.description}</div>
    </div>,
    size,
  );
}
