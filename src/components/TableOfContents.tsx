import type { TocEntry } from '@/lib/toc';

/**
 * Server-rendered, no JavaScript: a collapsible list on phones and tablets,
 * a sticky sidebar from `lg` up. Only shown when a post has three or more
 * sections; shorter posts do not need one.
 */
export default function TableOfContents({ entries }: { entries: TocEntry[] }): React.JSX.Element | null {
  if (entries.length < 3) return null;

  const list = (
    <ol className="space-y-1 border-l border-hairline">
      {entries.map((entry) => (
        <li key={entry.id}>
          <a
            href={`#${entry.id}`}
            className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-[0.95rem] leading-snug text-steel transition-colors hover:border-badge hover:text-graphite"
          >
            {entry.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details className="group mb-10 rounded-screen-sm bg-glass px-5 py-4 lg:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-graphite [&::-webkit-details-marker]:hidden">
          <span>
            Contents <span className="font-normal text-steel">({entries.length} sections)</span>
          </span>
          <span
            aria-hidden="true"
            className="text-xl leading-none text-steel transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <nav aria-label="Contents" className="mt-3 pb-1">
          {list}
        </nav>
      </details>

      <nav
        aria-labelledby="contents-heading"
        className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto overscroll-contain lg:block"
      >
        <h2 id="contents-heading" className="mb-3 text-sm font-semibold text-graphite">
          In this article
        </h2>
        {list}
      </nav>
    </>
  );
}
