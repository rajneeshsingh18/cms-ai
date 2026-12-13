import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAdminStatus } from '@/lib/auth';
import { getDeviceSlugById } from '@/lib/devices/admin';
import { DEVICE_KIND_INFO, devicePath, isDeviceKind } from '@/lib/devices/kinds';
import { phoneIdSchema } from '@/lib/phones/schema';

/**
 * Draft-mode preview of a phone or laptop page (ADR-016, ADR-021).
 *
 *   GET /api/phones/preview?id=<uuid>          turn draft mode on, then open /phones/<slug> or /laptops/<slug>
 *   GET /api/phones/preview?exit=1[&kind=LAPTOP] turn draft mode off, then go to that kind's admin list
 *                                               (admins) or home
 *
 * Draft mode makes the device page render the latest saved version, drafts
 * included, for this browser only; the static pages other readers get are
 * untouched. Only admins can turn it on. Anyone can turn it off, because the
 * preview cookie outlives a sign-out: the middleware lets ?exit through
 * without a session.
 *
 * Link here only with a plain <a> (DraftBanner does). Sign-out must not
 * redirect here: Clerk navigates with the client router, and following this
 * route's redirect would fetch the home page's RSC payload at the plain "/" URL,
 * which a CDN that ignores Vary could then cache and serve as the home page.
 */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

function text(body: string, status: number): Response {
  return new Response(body, { status, headers: { ...NO_STORE, 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  if (params.has('exit')) {
    (await draftMode()).disable();
    // Sending signed-out visitors to the admin list would only bounce them to the sign-in page. The cookie
    // is already cleared, so a failed session check just sends the visitor home.
    const isAdmin = (await getAdminStatus().catch(() => null))?.status === 'admin';
    const kind = params.get('kind');
    redirect(isAdmin ? DEVICE_KIND_INFO[isDeviceKind(kind) ? kind : 'PHONE'].adminPath : '/');
  }

  const status = await getAdminStatus();
  if (status.status === 'signed-out') redirect('/sign-in');
  if (status.status !== 'admin') return text('Not authorised to preview phones.', 403);

  const id = phoneIdSchema.safeParse(params.get('id'));
  if (!id.success) return text('Missing or invalid phone id.', 400);

  const device = await getDeviceSlugById(id.data);
  if (!device) return text('That phone does not exist. It may have been deleted.', 404);

  (await draftMode()).enable();
  redirect(devicePath(device.kind, device.slug));
}
