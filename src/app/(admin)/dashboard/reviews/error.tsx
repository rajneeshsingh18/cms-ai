'use client'; // Error boundaries must be Client Components.

import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';

/**
 * Shown when the moderation queue fails to load (the database is unreachable,
 * a query fails). "Try again" refetches the page from the server: reset()
 * alone would only re-render the error that came from it.
 */
export default function ReviewsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Reader reviews</h1>
      <div role="alert" className="rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
        <p className="font-bold">The reviews could not be loaded.</p>
        <p className="mt-2">
          The database may be out of reach for a moment. Try again; if it keeps failing, check the server logs
          {error.digest ? (
            <>
              {' '}
              for error <code className="rounded bg-white px-1.5 py-0.5 break-all">{error.digest}</code>
            </>
          ) : null}
          .
        </p>
        <button
          type="button"
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
          className="mt-4 inline-flex min-h-11 items-center rounded-md border-2 border-foreground bg-foreground px-4 font-mono text-sm text-amber-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
