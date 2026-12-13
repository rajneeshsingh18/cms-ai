import Link from 'next/link';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/**
 * The visible breadcrumb trail. Render the same items as BreadcrumbList
 * structured data (breadcrumbJsonLd in src/lib/seo.ts): Google reads both,
 * and shows breadcrumbs in desktop results. The last item is the current page.
 */
export default function Breadcrumbs({
  items,
  className,
}: {
  items: readonly BreadcrumbItem[];
  className?: string;
}): React.JSX.Element {
  const last = items.length - 1;
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-steel">
        {items.map((item, index) => (
          <li key={item.path} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {index === last ? (
              <span aria-current="page" className="font-semibold text-graphite">
                {item.name}
              </span>
            ) : (
              <Link
                href={item.path}
                prefetch={false}
                className="underline-offset-4 hover:text-graphite hover:underline"
              >
                {item.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
