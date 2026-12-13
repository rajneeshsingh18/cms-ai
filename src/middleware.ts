import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import type { NextRequest } from 'next/server';

/**
 * Clerk runs ONLY on admin, sign-in and admin-API routes (ADR-002).
 *
 * The original matcher ran Clerk on every request, adding a session handshake
 * (an extra redirect in development) and latency to static public pages, and
 * it "protected" `/admin/(.*)`, a path that does not exist — the admin route
 * group has no URL prefix. It also called `auth()` without `.protect()`, which
 * enforces nothing.
 *
 * This is the first line of defence only. The admin layout and every Server
 * Action re-check the session and the ADMIN_USER_IDS allow-list.
 */
const isAdminRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/posts(.*)',
  '/tags',
  '/settings(.*)',
  '/messages(.*)',
  '/api/posts(.*)',
  // Draft-mode preview of unpublished phones (ADR-016); the route re-checks the admin allow-list.
  '/api/phones(.*)',
]);

/**
 * Leaving a draft-mode preview needs no session. The preview cookie outlives a
 * sign-out, so a signed-out browser must still be able to turn it off, or
 * drafts stay visible there. With ?exit the route only turns draft mode off.
 * Clerk still runs on this request, so the route can tell admins apart.
 */
function isPreviewExit(request: NextRequest): boolean {
  return request.nextUrl.pathname === '/api/phones/preview' && request.nextUrl.searchParams.has('exit');
}

export default clerkMiddleware(
  async (auth, request) => {
    if (isAdminRoute(request) && !isPreviewExit(request)) await auth.protect();
  },
  { signInUrl: '/sign-in' },
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/posts/:path*',
    '/tags',
    '/settings/:path*',
    '/messages/:path*',
    '/sign-in/:path*',
    '/api/posts/:path*',
    '/api/phones/:path*',
  ],
};
