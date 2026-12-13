import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import bundleAnalyzer from '@next/bundle-analyzer';

const isDev = process.env.NODE_ENV !== 'production';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || '';

/**
 * Clerk's Frontend API host is encoded in the publishable key:
 * pk_(test|live)_<base64("<host>$")>. Deriving it keeps the admin CSP exact
 * for dev (`*.clerk.accounts.dev`) and production (custom `clerk.<domain>`).
 */
function clerkFrontendApiOrigins(): string[] {
  const encoded = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '').split('_')[2];
  const fallback = ['https://*.clerk.accounts.dev', 'https://*.clerk.com'];
  if (!encoded) return fallback;
  try {
    const host = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '');
    return /^[a-z0-9.-]+$/i.test(host) ? [`https://${host}`] : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Content-Security-Policy (ADR-006).
 *
 * Public pages are statically generated, so per-request nonces are not an
 * option (they force dynamic rendering and would forfeit the CDN cache).
 * `script-src 'self' 'unsafe-inline'` is required for Next's inline RSC
 * bootstrap; the policy still blocks every third-party script origin, plugins,
 * framing and <base> hijacking. Post HTML is sanitised server-side, which is
 * the primary XSS control; CSP is defence in depth.
 */
function contentSecurityPolicy(
  extra: { script?: string[]; connect?: string[]; frame?: string[]; worker?: string[] } = {},
): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), ...(extra.script ?? [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...(isDev ? ['ws:'] : []), ...(extra.connect ?? [])],
    'frame-src': extra.frame?.length ? extra.frame : ["'none'"],
    'worker-src': ["'self'", ...(extra.worker ?? [])],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    'manifest-src': ["'self'"],
  };
  const policy = Object.entries(directives).map(([key, values]) => `${key} ${values.join(' ')}`);
  if (!isDev && siteUrl.startsWith('https://')) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}

const clerk = clerkFrontendApiOrigins();
const publicCsp = contentSecurityPolicy();
const adminCsp = contentSecurityPolicy({
  script: [...clerk, 'https://challenges.cloudflare.com'],
  connect: clerk,
  frame: ["'self'", ...clerk, 'https://challenges.cloudflare.com'],
  worker: ['blob:'],
});

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), browsing-topics=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
];

/** Routes that render Clerk UI. The admin group has no URL prefix, so they are listed. */
const ADMIN_SOURCES = [
  '/dashboard/:path*',
  '/posts/:path*',
  '/tags',
  '/settings/:path*',
  '/messages/:path*',
  '/sign-in/:path*',
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets benchmark/CI builds run next to a `next dev` that owns `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,

  /**
   * ISR pages send `Cache-Control: s-maxage=<revalidate>, stale-while-revalidate=<expireTime - revalidate>`.
   * With revalidate = 3600 this yields s-maxage=3600, stale-while-revalidate=86400.
   */
  expireTime: 3600 + 86400,

  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    // Fewer, well-spaced widths = better CDN cache hit rate at Cloudinary.
    deviceSizes: [384, 640, 750, 828, 1080, 1280, 1664, 1920],
    imageSizes: [64, 128, 256],
    // 50 = THUMBNAIL_QUALITY (→ q_auto:eco in the loader); 75 = Next's default.
    qualities: [50, 75],
  },

  experimental: {
    // The default 1 MB limit silently rejected most featured-image uploads.
    serverActions: { bodySizeLimit: '6mb' },
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          ...securityHeaders,
          { key: 'Content-Security-Policy', value: publicCsp },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
      // Later entries override earlier ones for the same header key.
      ...ADMIN_SOURCES.map((source) => ({
        source,
        headers: [
          { key: 'Content-Security-Policy', value: adminCsp },
          // Clerk OAuth may use popups.
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      })),
      {
        source: '/:file(.+\\.(?:ico|svg|png|jpg|jpeg|webp|avif|woff2))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ];
  },

  async redirects() {
    return [
      // Pagination moved from `/?page=N` (dynamic on every request) to static `/page/N`.
      {
        source: '/',
        has: [{ type: 'query', key: 'page', value: '(?<page>[2-9]|[1-9]\\d+)' }],
        destination: '/page/:page',
        permanent: true,
      },
      { source: '/page/1', destination: '/', permanent: true },
      // The old sitemap advertised `/tags`, which is the admin tag manager; the public index is `/topic`.
      { source: '/topics', destination: '/topic', permanent: true },
      // The 26 KB default favicon.ico was replaced by the generated ~1 KB PNG at /icon (src/app/icon.tsx).
      { source: '/favicon.ico', destination: '/icon', permanent: true },
    ];
  },
};

/** Set once the warning below is shown. Build workers inherit it through the environment. */
const SITE_URL_WARNED = 'SITE_URL_WARNING_SHOWN';

/**
 * The variables configuredSiteUrl() in src/lib/site.ts reads the site URL from
 * (a unit test keeps the two in step). This file imports no project module:
 * Next loads it through a require hook that resolves relative imports against
 * the working directory, so `next build <dir>` from another folder would fail.
 */
const SITE_URL_SOURCES = ['NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_BASE_URL', 'VERCEL_PROJECT_PRODUCTION_URL'] as const;

/**
 * A production build fixes the site URL in canonical links, the sitemap and
 * share images, so a build without one says so. It still succeeds: a local
 * `next build` needs no domain. Next evaluates this config in the main process
 * and again in each build worker, hence the flag.
 */
function warnIfNoSiteUrl(phase: string): void {
  if (phase !== PHASE_PRODUCTION_BUILD || process.env[SITE_URL_WARNED]) return;
  if (process.env.VERCEL === '1' || SITE_URL_SOURCES.some((name) => process.env[name])) return;
  console.warn(
    " ⚠ NEXT_PUBLIC_SITE_URL is not set, so this build uses http://localhost:3000 in canonical links, the sitemap, robots.txt, structured data and share images. Set it to the site's public origin (for example https://blog.example.com) when building for production.",
  );
  process.env[SITE_URL_WARNED] = '1';
}

export default function config(phase: string): NextConfig {
  warnIfNoSiteUrl(phase);
  return bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })(nextConfig);
}
