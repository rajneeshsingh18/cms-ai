import Form from 'next/form';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * GET search form. `next/form` turns the submit into a client-side
 * navigation to /search?q=… and prefetches that route; without JavaScript it
 * is an ordinary form submission, so search works either way.
 */
export default function SearchForm({
  id,
  defaultValue,
  className,
}: {
  /** Unique per page: the label points at it. */
  id: string;
  defaultValue?: string;
  className?: string;
}): React.JSX.Element {
  return (
    <Form action="/search" role="search" className={cn('flex w-full items-center gap-2', className)}>
      <label htmlFor={id} className="sr-only">
        Search articles
      </label>
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel"
          aria-hidden="true"
        />
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder="Search reviews…"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={100}
          className="h-12 w-full rounded-full border border-control bg-paper pr-4 pl-11 text-base text-graphite placeholder:text-steel [&::-webkit-search-cancel-button]:cursor-pointer"
        />
      </div>
      <button
        type="submit"
        className="h-12 shrink-0 rounded-full bg-graphite px-5 font-semibold text-paper transition-colors hover:bg-badge"
      >
        Search
      </button>
    </Form>
  );
}
