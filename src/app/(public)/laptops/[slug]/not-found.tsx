import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Laptop not found',
  robots: { index: false },
};

/**
 * 404 for /laptops/<slug> (an unknown slug or a draft). Rendered inside the
 * public layout, so the header and footer are already there; it points to
 * the laptop listing rather than the site-wide search, which covers articles.
 */
export default function LaptopNotFound(): React.JSX.Element {
  return (
    <div className="blueprint">
      <div className="page-container py-16 md:py-24">
        <p className="flex items-center gap-2 font-semibold text-steel">
          <span aria-hidden="true" className="size-2 rounded-full bg-badge" />
          Error 404
        </p>
        <h1 className="mt-3 font-condensed text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.95] font-extrabold tracking-tight">
          Laptop not found
        </h1>
        <p className="mt-5 max-w-xl text-lg text-pretty text-steel">
          There is no published page for this laptop. It may have been renamed or unpublished, or the address may have a
          typo. Every laptop we cover is in the laptop listing.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/laptops"
            className="inline-flex h-11 items-center rounded-full bg-graphite px-5 font-semibold text-paper transition-colors hover:bg-badge"
          >
            Browse all laptops
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border border-control px-5 font-semibold transition-colors hover:border-graphite"
          >
            Go to the home page
          </Link>
        </div>
      </div>
    </div>
  );
}
