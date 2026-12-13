/**
 * Site-wide constants. Safe to import from server and client code.
 *
 * `NEXT_PUBLIC_*` variables are referenced literally so Next.js can inline
 * them at build time; `NEXT_PUBLIC_BASE_URL` is still honoured because the
 * original sitemap used it.
 */

/** The origin used when none is configured: right for `next dev`, wrong in a deployed build. */
export const LOCAL_SITE_URL = 'http://localhost:3000';

/**
 * Environment variables, as in process.env. The site URL comes from
 * NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_BASE_URL or VERCEL_PROJECT_PRODUCTION_URL;
 * VERCEL is "1" on Vercel.
 */
export type SiteUrlEnv = Record<string, string | undefined>;

/** The configured site origin without a trailing slash, or null when none is set. */
export function configuredSiteUrl(env: SiteUrlEnv): string | null {
  // `||`: an empty NEXT_PUBLIC_SITE_URL (as copied from .env.example) must not hide NEXT_PUBLIC_BASE_URL.
  const explicit = env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_BASE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  // Vercel exposes the production domain at build time; use it as a fallback.
  const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercelHost ? `https://${vercelHost}` : null;
}

function resolveSiteUrl(): string {
  const configured = configuredSiteUrl({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  });
  return configured ?? LOCAL_SITE_URL;
}

export const siteConfig = {
  name: 'My AI Blog',
  shortName: 'AI Blog',
  description: 'Smartphone reviews, buying advice and mobile tech news for people choosing their next phone.',
  url: resolveSiteUrl(),
  locale: 'en_US',
  author: 'My AI Blog',
  /** The letter on the favicon, home-screen icon and About page mark. */
  monogram: 'B',
  /** Posts per listing page. Changing it changes every paginated URL, so treat it as stable. */
  postsPerPage: 6,
  /** Seconds before a statically generated page is regenerated in the background. */
  revalidateSeconds: 3600,
  /** Shown on /terms and /privacy. Update it whenever either page changes. */
  legalUpdated: '2026-12-10',
} as const;

/** Primary navigation: the header's links on desktop and in the mobile menu. The footer lists its own. */
export const primaryNav = [
  { href: '/', label: 'Home' },
  { href: '/phones', label: 'Phones' },
  { href: '/laptops', label: 'Laptops' },
  { href: '/topic', label: 'Topics' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
] as const;

/** Absolute URL for a site path, for canonical links, feeds and JSON-LD. */
export function absoluteUrl(path = '/'): string {
  return new URL(path, `${siteConfig.url}/`).toString();
}
