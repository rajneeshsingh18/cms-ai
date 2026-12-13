import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  /** Builds the URL for a page, e.g. (n) => n === 1 ? '/' : `/page/${n}`. */
  hrefFor: (page: number) => string;
}

const linkClass =
  'inline-flex h-11 items-center gap-2 rounded-full border border-control px-5 font-semibold text-graphite transition-colors hover:border-graphite hover:bg-graphite hover:text-paper';
const disabledClass =
  'inline-flex h-11 items-center gap-2 rounded-full border border-hairline px-5 font-semibold text-steel/70';

/**
 * Server component. "Previous" on page 1 and "Next" on the last page render
 * as inert text (an anchor cannot be disabled; the original linked to
 * `?page=0` and to an empty page).
 */
export default function PaginationControls({
  currentPage,
  totalPages,
  hrefFor,
}: PaginationControlsProps): React.JSX.Element | null {
  if (totalPages <= 1) return null;
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 border-t border-hairline pt-8">
      {hasPrev ? (
        <Link href={hrefFor(currentPage - 1)} rel="prev" className={linkClass}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={disabledClass}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Previous
        </span>
      )}
      <p className="text-sm text-steel tabular-nums">
        Page <span className="font-semibold text-graphite">{currentPage}</span> of {totalPages}
      </p>
      {hasNext ? (
        <Link href={hrefFor(currentPage + 1)} rel="next" className={linkClass}>
          Next <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={disabledClass}>
          Next <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
