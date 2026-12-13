import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { siteConfig } from '@/lib/site';
import { themeInitScript } from '@/lib/theme';
import './globals.css';

/**
 * Root layout: deliberately free of auth providers.
 *
 * ClerkProvider used to wrap the whole app, which loaded ~300 KB of Clerk
 * JavaScript on every public page. It now lives in the admin and sign-in
 * layouts only (ADR-002).
 */

// next/font self-hosts the file (no Google request at runtime), subsets to
// Latin, preloads it and applies `font-display: swap`. One variable file
// covers every weight and the width axis used by the condensed headlines
// (`font-condensed` in globals.css), so the site loads a single font file.
const archivo = Archivo({ subsets: ['latin'], display: 'swap', variable: '--font-archivo', axes: ['wdth'] });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  openGraph: {
    type: 'website',
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: { card: 'summary_large_image' },
  // Lets Google show large image previews (Discover, results). A page's own `robots` replaces this object.
  robots: { googleBot: { 'max-image-preview': 'large' } },
  alternates: {
    types: { 'application/rss+xml': [{ url: '/feed.xml', title: `${siteConfig.name} RSS` }] },
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    // suppressHydrationWarning: the <head> script sets data-theme before React hydrates.
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        {/* Blocking on purpose: applies the reader's theme before first paint (no white flash). */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
        {/* Real-user Core Web Vitals; the script only exists on Vercel deployments. */}
        {process.env.VERCEL === '1' ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}
