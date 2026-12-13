'use client';

import { useEffect, useRef, useState } from 'react';
import type { SectionNavItem } from './helpers';

/**
 * Distance from the top of the viewport, in px, at which a section becomes
 * the current one: below the header (64) and this bar (44), and at or below
 * where an anchor jump lands (html scroll-padding 80 + the section's
 * scroll-margin 56, see page.css).
 */
const LINE = 144;

/** Room kept above a focused control: its focus ring (a 3px outline 2px outside it) and a little air. */
export const FOCUS_CLEARANCE = 12;

interface Edges {
  top: number;
  bottom: number;
}

/**
 * How far, in px, to scroll the page up so a newly focused control and its
 * focus ring clear this bar. 0 when the bar is not stuck (in the page's flow
 * it sits above everything after it), when the control is clear already, and
 * when the control lies wholly above the bar (in the header, or above the
 * window): the browser scrolls those into view itself, past html's
 * scroll-padding.
 */
export function focusOverlap(bar: Edges, stickyTop: number, control: Edges): number {
  if (bar.top > stickyTop + 1 || control.bottom <= bar.top) return 0;
  return Math.max(0, bar.bottom + FOCUS_CLEARANCE - control.top);
}

/**
 * True when scrolling cannot move the element: it is in a fixed box, or in a
 * sticky one held at its offset (the header, this bar). A sticky column that
 * is leaving the window moves with the page, so it does not count.
 */
function heldInPlace(element: Element): boolean {
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    const { position, top } = window.getComputedStyle(node);
    if (position === 'fixed') return true;
    if (position === 'sticky' && Math.abs(node.getBoundingClientRect().top - Number.parseFloat(top)) < 1) return true;
  }
  return false;
}

/**
 * The phone page's sticky "on this page" bar. Plain anchor links, so it
 * works without JavaScript; with it, the link of the section being read is
 * marked current. An IntersectionObserver watching a 1 px band at LINE says
 * when a section edge crosses it, and the current section is then the last
 * one whose top is above the line. No scroll listeners and no scroll hijacking.
 *
 * It also keeps keyboard focus in sight (WCAG 2.4.11, Focus Not Obscured).
 * html's scroll-padding clears the header only, and a browser leaves a newly
 * focused control where it is once it sits below that, even under this bar
 * (Chromium ignores scroll-margin when it scrolls to focus). Such a control is
 * scrolled just clear of the bar. Mouse focus is left alone: a click focuses
 * buttons too, and moving the page under the pointer could lose the click.
 */
export default function SectionNav({ label, items }: { label: string; items: SectionNavItem[] }): React.JSX.Element {
  const [active, setActive] = useState(items[0]?.id ?? '');
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const links = useRef(new Map<string, HTMLAnchorElement>());
  const ids = items.map((item) => item.id).join(' ');

  useEffect(() => {
    const sections = ids
      .split(' ')
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    const first = sections[0];
    if (!first) return undefined;

    let frame = 0;
    let timer = 0;
    let observer: IntersectionObserver | null = null;

    const update = (): void => {
      frame = 0;
      let current = first.id;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= LINE + 1) current = section.id;
      }
      setActive(current);
    };
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    const observe = (): void => {
      observer?.disconnect();
      const bottom = Math.max(0, window.innerHeight - LINE - 1);
      observer = new IntersectionObserver(schedule, { rootMargin: `-${LINE}px 0px -${bottom}px 0px` });
      for (const section of sections) observer.observe(section);
    };
    // The band is sized from the viewport height, so rebuild it when that changes.
    const onResize = (): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        observe();
        schedule();
      }, 150);
    };

    observe();
    schedule();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [ids]);

  useEffect(() => {
    const nav = navRef.current;
    // Without :focus-visible there is no telling keyboard focus from a click.
    if (!nav || !CSS.supports('selector(:focus-visible)')) return undefined;
    const onFocusIn = (event: FocusEvent): void => {
      const control = event.target;
      if (!(control instanceof Element) || !control.matches(':focus-visible') || heldInPlace(control)) return;
      const stickyTop = Number.parseFloat(window.getComputedStyle(nav).top);
      const overlap = focusOverlap(nav.getBoundingClientRect(), stickyTop, control.getBoundingClientRect());
      if (overlap > 0) window.scrollBy({ top: -overlap, behavior: 'instant' });
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  // On phones the bar scrolls sideways: keep the current link in view.
  useEffect(() => {
    const list = listRef.current;
    const link = links.current.get(active);
    if (!list || !link) return;
    const start = link.offsetLeft;
    const end = start + link.offsetWidth;
    if (start >= list.scrollLeft && end <= list.scrollLeft + list.clientWidth) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({ left: Math.max(0, start - 16), behavior: reduce ? 'auto' : 'smooth' });
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      className="sticky top-16 z-30 border-b border-hairline bg-paper/95 backdrop-blur-md"
    >
      <div className="page-container flex items-center gap-8">
        <p className="hidden max-w-[16rem] shrink-0 truncate font-condensed text-lg leading-none font-bold tracking-tight lg:block">
          {label}
        </p>
        <ul
          ref={listRef}
          className="relative -mx-4 flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:none] sm:-mx-6 sm:px-3 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const current = item.id === active;
            return (
              <li key={item.id} className="shrink-0">
                <a
                  ref={(node) => {
                    if (node) links.current.set(item.id, node);
                    else links.current.delete(item.id);
                  }}
                  href={`#${item.id}`}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => setActive(item.id)}
                  className={`relative inline-flex h-11 items-center px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-offset-[-3px] ${
                    current ? 'text-graphite' : 'text-steel hover:text-graphite'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-badge transition-opacity ${
                      current ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
