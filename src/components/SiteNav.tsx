'use client';

import { Menu, Search, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import HoverPrefetchLink from '@/components/HoverPrefetchLink';
import ThemeToggle from '@/components/ThemeToggle';
import { primaryNav } from '@/lib/site';

/** Which top-level section a path belongs to, for `aria-current` and the active marker. */
function isActive(href: string, pathname: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/page/');
  if (href === '/topic') return pathname === '/topic' || pathname.startsWith('/tags/');
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Header navigation: inline links from `md` up, a disclosure menu below.
 *
 * A client component only because it needs the current path (the header lives
 * in the layout, which does not re-render on navigation) and the menu's open
 * state. The menu closes on navigation and on Escape, and returns focus to
 * its button.
 */
export default function SiteNav(): React.JSX.Element {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <nav aria-label="Main" className="hidden h-full items-stretch md:flex">
        {primaryNav.map((item) => (
          <HoverPrefetchLink
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href, pathname) ? 'page' : undefined}
            className="relative flex items-center px-3 text-[0.95rem] font-medium text-steel transition-colors hover:text-graphite aria-[current=page]:text-graphite aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-badge"
          >
            {item.label}
          </HoverPrefetchLink>
        ))}
      </nav>

      <div className="flex items-center gap-1">
        <HoverPrefetchLink
          href="/search"
          aria-label="Search articles"
          aria-current={pathname === '/search' ? 'page' : undefined}
          className="grid size-11 place-items-center rounded-full text-graphite transition-colors hover:bg-glass aria-[current=page]:bg-glass"
        >
          <Search className="size-5" aria-hidden="true" />
        </HoverPrefetchLink>
        <ThemeToggle />
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((value) => !value)}
          className="grid size-11 place-items-center rounded-full text-graphite transition-colors hover:bg-glass md:hidden"
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          <span className="sr-only">Menu</span>
        </button>
      </div>

      {open ? (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full border-b border-hairline bg-paper px-4 pb-6 shadow-[0_12px_24px_-16px_rgb(22_24_27/0.35)] md:hidden"
        >
          <nav aria-label="Main">
            <ul>
              {primaryNav.map((item) => (
                <li key={item.href} className="border-b border-hairline last:border-b-0">
                  <HoverPrefetchLink
                    href={item.href}
                    aria-current={isActive(item.href, pathname) ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between py-4 font-condensed text-3xl font-extrabold text-graphite"
                  >
                    {item.label}
                    {isActive(item.href, pathname) ? (
                      <span className="size-2.5 rounded-full bg-badge" aria-hidden="true" />
                    ) : null}
                  </HoverPrefetchLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}
    </>
  );
}
