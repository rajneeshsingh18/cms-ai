'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/**
 * Error boundary for public pages. The server-side details are logged by
 * `onRequestError` (instrumentation.ts); the `digest` lets support match a
 * user report to that log line without exposing internals.
 */
export default function PublicError({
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
    <div className="page-container py-16 md:py-24" role="alert">
      <h1 className="font-condensed text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.98] font-extrabold tracking-tight">
        This page didn&apos;t load
      </h1>
      <p className="mt-5 max-w-xl text-lg text-steel">
        Something went wrong on our side. Try again; if it keeps happening, tell us through the contact page and include
        the reference below.
      </p>
      {error.digest ? <p className="mt-3 text-sm text-steel tabular-nums">Reference: {error.digest}</p> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-11 items-center rounded-full bg-graphite px-5 font-semibold text-paper transition-colors hover:bg-badge"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full border border-control px-5 font-semibold transition-colors hover:border-graphite"
        >
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
