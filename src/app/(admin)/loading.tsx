import { Skeleton } from '@/components/ui/skeleton';

/**
 * Instant feedback for admin navigations.
 *
 * Admin pages are dynamic (they read the session and query the database on
 * every request), so a click used to show nothing until the server answered:
 * ~0.3–0.6 s in production from a distant region, 1–2 s in `next dev` against
 * a remote database. With this boundary the sidebar stays put and the content
 * area switches to a skeleton immediately; in production `next/link` prefetches
 * this shell, so it appears with no network wait at all.
 *
 * Deliberately NOT added to the public route group: a loading boundary there
 * starts streaming before `notFound()` can run, which turns real 404s into
 * "soft 404s" with HTTP 200 (bad for SEO). Public pages are static anyway.
 */
export default function AdminLoading(): React.JSX.Element {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-1/3 bg-amber-100" />
        <Skeleton className="h-9 w-28 bg-amber-100" />
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-6 w-20 bg-amber-100" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full bg-amber-100" />
        ))}
      </div>
    </div>
  );
}
