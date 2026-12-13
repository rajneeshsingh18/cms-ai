import { cn } from '@/lib/utils';

/**
 * Title block for inner pages (archive, topics, about, contact, legal,
 * search). Left-aligned like everything else; the condensed title is the
 * page's one large element.
 */
export default function PageHeader({
  title,
  description,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Extra content under the description: counts, links, a search field. */
  children?: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <header className={cn('border-b border-hairline pt-10 pb-8 md:pt-14 md:pb-10', className)}>
      <h1 className="font-condensed text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.98] font-extrabold tracking-tight text-balance text-graphite">
        {title}
      </h1>
      {description ? <p className="mt-4 max-w-2xl text-lg text-pretty text-steel">{description}</p> : null}
      {children}
    </header>
  );
}
