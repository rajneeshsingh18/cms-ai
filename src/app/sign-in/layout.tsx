import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

/** Clerk is scoped to auth and admin routes only (ADR-002). */
export default function SignInLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <ClerkProvider signInUrl="/sign-in" signInFallbackRedirectUrl="/dashboard" afterSignOutUrl="/">
      {children}
    </ClerkProvider>
  );
}
