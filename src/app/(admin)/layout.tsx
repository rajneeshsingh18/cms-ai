import type { Metadata } from 'next';
import { ClerkProvider, SignOutButton } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { Toaster } from '@/components/ui/sonner';
import { getAdminStatus } from '@/lib/auth';
import AdminLayoutClient from './admin-layout-client';
import './admin.css';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

/**
 * Admin shell. Clerk's provider and toasts load only here (ADR-002), so their
 * JavaScript never reaches public readers.
 *
 * Authorisation is checked on the server for every render: signed-out users
 * go to /sign-in; signed-in users who are not on ADMIN_USER_IDS get a 403
 * screen instead of the CMS.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }): Promise<React.JSX.Element> {
  const status = await getAdminStatus();
  if (status.status === 'signed-out') redirect('/sign-in');

  return (
    <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
      {status.status === 'admin' ? (
        <AdminLayoutClient>{children}</AdminLayoutClient>
      ) : (
        <main className="flex min-h-screen items-center justify-center bg-amber-100 p-4">
          <div
            role="alert"
            className="max-w-md rounded-lg border-2 border-foreground bg-white p-8 text-center shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
          >
            <h1 className="font-serif text-2xl font-bold">Not authorised</h1>
            <p className="mt-3 font-mono text-sm text-foreground/80">
              Your account is signed in but is not an administrator of this site. Ask the site owner to add your user ID
              to ADMIN_USER_IDS.
            </p>
            <p className="mt-3 break-all font-mono text-xs text-foreground/60">User ID: {status.userId}</p>
            <SignOutButton>
              <button
                type="button"
                className="mt-6 rounded-md border-2 border-foreground bg-foreground px-4 py-2 font-mono text-sm text-amber-50"
              >
                Sign out
              </button>
            </SignOutButton>
          </div>
        </main>
      )}
      <Toaster />
    </ClerkProvider>
  );
}
