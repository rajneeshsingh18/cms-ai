import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import middleware, { config } from '@/middleware';

/*
 * The middleware's route rules (ADR-002). clerkMiddleware is replaced by the
 * handler it wraps, so each test calls that handler with a fake auth() and a
 * real NextRequest. The route matcher is Clerk's own.
 */

vi.mock('@clerk/nextjs/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  clerkMiddleware: (handler: unknown) => handler,
}));

type Handler = (auth: { protect: () => Promise<void> }, request: NextRequest) => Promise<void>;

const PHONE_ID = '3f8a1c2e-9b4d-4e6f-8a1b-2c3d4e5f6a7b';

/** True when the middleware asked Clerk for a session (auth.protect()). */
async function requiresSession(path: string): Promise<boolean> {
  const protect = vi.fn(async (): Promise<void> => {});
  await (middleware as unknown as Handler)({ protect }, new NextRequest(`https://cms.example${path}`));
  return protect.mock.calls.length > 0;
}

describe('middleware', () => {
  it('lets anyone leave a draft-mode preview, signed in or not', async () => {
    expect(await requiresSession('/api/phones/preview?exit=1')).toBe(false);
    expect(await requiresSession('/api/phones/preview?exit')).toBe(false);
    // The route handles ?exit first, so this only turns draft mode off.
    expect(await requiresSession(`/api/phones/preview?id=${PHONE_ID}&exit=1`)).toBe(false);
  });

  it('still requires a session to start a preview and for every other admin route', async () => {
    for (const path of [
      `/api/phones/preview?id=${PHONE_ID}`,
      '/api/phones/preview',
      '/api/phones/preview/other?exit=1',
      '/api/phones/other?exit=1',
      '/dashboard/phones?exit=1',
      '/posts',
      '/api/posts/123',
    ]) {
      expect(await requiresSession(path), path).toBe(true);
    }
  });

  it('leaves public pages alone', async () => {
    expect(await requiresSession('/phones/acme-nova-5-pro')).toBe(false);
  });

  it('keeps running Clerk on the preview route, so the route can still tell admins apart', () => {
    expect(config.matcher).toContain('/api/phones/:path*');
  });
});
