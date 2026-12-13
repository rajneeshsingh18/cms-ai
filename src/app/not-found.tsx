import type { Metadata } from 'next';
import Link from 'next/link';
import PublicFooter from '@/components/PublicFooter';
import PublicHeader from '@/components/PublicHeader';
import SearchForm from '@/components/SearchForm';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
};

/** Site-wide 404. Rendered with the public chrome so visitors can search or navigate on. */
export default function NotFound(): React.JSX.Element {
  return (
    <div data-site="public" className="flex min-h-screen flex-col bg-paper text-graphite">
      <PublicHeader />
      <main id="main" className="blueprint flex-1">
        <div className="page-container py-16 md:py-24">
          <p className="flex items-center gap-2 font-semibold text-steel">
            <span className="size-2 rounded-full bg-badge" aria-hidden="true" />
            Error 404
          </p>
          <h1 className="mt-3 font-condensed text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.95] font-extrabold tracking-tight">
            Page not found
          </h1>
          <p className="mt-5 max-w-xl text-lg text-steel">
            This page has moved, been unpublished or never existed. Search for what you were after, or start from the
            latest stories.
          </p>
          <SearchForm id="not-found-search" className="mt-8 max-w-lg" />
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex h-11 items-center rounded-full bg-graphite px-5 font-semibold text-paper transition-colors hover:bg-badge"
            >
              Go to the home page
            </Link>
            <Link
              href="/topic"
              className="inline-flex h-11 items-center rounded-full border border-control px-5 font-semibold transition-colors hover:border-graphite"
            >
              Browse topics
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
