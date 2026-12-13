import Link from 'next/link';
import type { TagWithCount } from '@/lib/posts';
import { cn } from '@/lib/utils';

/**
 * Topic links with their story counts. Replaces the floating tag bubbles:
 * the bobbing animation was motion nobody asked for, and bubble size was a
 * weaker signal than the number itself.
 */
export default function TopicChips({
  tags,
  className,
}: {
  tags: TagWithCount[];
  className?: string;
}): React.JSX.Element | null {
  if (tags.length === 0) return null;
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {tags.map((tag) => (
        <li key={tag.name}>
          {/* Tag names can contain spaces and symbols, so they are encoded. */}
          <Link
            href={`/tags/${encodeURIComponent(tag.name)}`}
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-hairline bg-paper px-4 py-2 font-medium text-graphite transition-colors hover:border-graphite"
          >
            {tag.name}
            <span className="text-sm text-steel tabular-nums" aria-hidden="true">
              {tag.count}
            </span>
            <span className="sr-only">
              , {tag.count} {tag.count === 1 ? 'story' : 'stories'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Most-covered topics first; ties alphabetical. */
export function popularTags(tags: TagWithCount[], limit: number): TagWithCount[] {
  return [...tags]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
    .slice(0, limit);
}
