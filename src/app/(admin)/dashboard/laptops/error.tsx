'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { primaryButton, secondaryLink } from '@/app/(admin)/dashboard/phones/form-fields';

/** Error boundary for the laptop manager, so a failure here does not fall through to the global error page. */
export default function LaptopsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="space-y-4 rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
      <h1 className="font-serif text-2xl font-bold tracking-wide md:text-3xl">The laptop manager hit a problem</h1>
      <p>This page could not be loaded. Saved laptops are not affected; try again in a moment.</p>
      {error.digest ? <p className="text-xs">Reference for the logs: {error.digest}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={primaryButton}>
          Try again
        </button>
        <Link href="/dashboard/laptops" className={secondaryLink}>
          All laptops
        </Link>
      </div>
    </div>
  );
}
