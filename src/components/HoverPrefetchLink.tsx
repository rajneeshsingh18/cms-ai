'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, type ComponentProps } from 'react';

type HoverPrefetchLinkProps = Omit<ComponentProps<typeof Link>, 'prefetch' | 'href'> & { href: string };

/**
 * Prefetches the target route on hover, focus or touch instead of when the
 * link scrolls into view.
 *
 * Why: next/link's default viewport prefetch would download the payload of
 * every card on a listing page (6+ articles) on load, competing with the LCP
 * image on slow mobile connections. Intent-based prefetch still makes the
 * click feel instant (~100–300 ms of hover lead time) for the post the reader
 * actually chose.
 */
export default function HoverPrefetchLink({
  href,
  onMouseEnter,
  onFocus,
  onTouchStart,
  ...props
}: HoverPrefetchLinkProps): React.JSX.Element {
  const router = useRouter();
  const done = useRef(false);
  const prefetch = useCallback(() => {
    if (done.current) return;
    done.current = true;
    router.prefetch(href);
  }, [href, router]);

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={(event) => {
        prefetch();
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        prefetch();
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        prefetch();
        onTouchStart?.(event);
      }}
      {...props}
    />
  );
}
