'use client';

import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { anchorFor, filterGroups, topicCount, type TopicGroup } from '@/lib/topics';

/**
 * The topics index, laid out like a phone's contacts list: a letter in the
 * margin of each section, a letter rail at the thumb edge, and a search field
 * that filters the list as you type.
 *
 * - The rail marks the section in view (`aria-current="location"`), and on a
 *   touch screen dragging along it jumps the page letter by letter, with a
 *   bubble showing the letter under the finger, as phones do.
 * - Without JavaScript the whole list and the rail's jump links still work;
 *   only the finder is hidden (`js:` variant).
 * - Filtering hides whole sections and greys their letters out in the rail.
 *   The match count is announced; no match offers a way out.
 */
export default function TopicIndex({ groups }: { groups: TopicGroup[] }): React.JSX.Element {
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => filterGroups(groups, query), [groups, query]);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const shown = visible.reduce((sum, group) => sum + group.items.length, 0);
  const letters = useMemo(() => new Set(visible.map((group) => group.letter)), [visible]);
  const searching = query.trim() !== '';

  // The active letter is the last section whose top has passed the header.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const sections = Array.from(list.querySelectorAll<HTMLElement>('section[data-letter]'));
    let frame = 0;
    const update = (): void => {
      frame = 0;
      let current: string | null = null;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 96) current = section.dataset.letter ?? null;
      }
      setActive(current);
    };
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [visible]);

  const jumpTo = (letter: string): void => {
    document.getElementById(anchorFor(letter))?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  // Touch and pen: sliding a finger along the rail jumps letter by letter (a touch pointer is captured by
  // the element it went down on, so the moves keep arriving here). The mouse keeps plain clicks.
  const onRailPointer = (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType === 'mouse') return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-rail-letter]');
    const letter = target?.dataset.railLetter;
    if (!letter || !letters.has(letter) || letter === dragged) return;
    setDragged(letter);
    jumpTo(letter);
  };
  const endRailPointer = (): void => setDragged(null);

  const inputId = `${id}-find`;

  return (
    <div className="max-w-3xl pt-8 md:pt-10">
      <div className="hidden js:block">
        <label htmlFor={inputId} className="sr-only">
          Find a topic
        </label>
        <div className="relative max-w-xl">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel"
          />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setQuery('');
            }}
            placeholder="Brand, model or theme"
            autoComplete="off"
            maxLength={60}
            className="h-12 w-full rounded-full border border-control bg-paper pr-12 pl-11 text-base text-graphite placeholder:text-steel [&::-webkit-search-cancel-button]:hidden"
          />
          {searching ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-graphite transition-colors hover:bg-glass"
            >
              <X aria-hidden="true" className="size-5" />
              <span className="sr-only">Clear the search</span>
            </button>
          ) : null}
        </div>
        <p role="status" aria-live="polite" className="mt-3 text-sm text-steel tabular-nums">
          {searching ? `${shown} of ${total} topics match.` : `${topicCount(total)}, A to Z.`}
        </p>
      </div>

      <div className="mt-6 flex items-start gap-3 sm:gap-6 md:mt-8">
        {/* The rail comes first for keyboard and screen-reader users: it is the page's navigation. */}
        <nav
          aria-label="Jump to letter"
          onPointerDown={onRailPointer}
          onPointerMove={onRailPointer}
          onPointerUp={endRailPointer}
          onPointerCancel={endRailPointer}
          className="sticky top-20 order-last shrink-0 touch-none select-none self-start py-1"
        >
          <ul className="flex flex-col items-center gap-px">
            {groups.map((group) => {
              const on = letters.has(group.letter);
              const current = active === group.letter;
              return (
                <li key={group.letter}>
                  <a
                    href={`#${anchorFor(group.letter)}`}
                    data-rail-letter={group.letter}
                    aria-current={current ? 'location' : undefined}
                    aria-disabled={on ? undefined : true}
                    tabIndex={on ? undefined : -1}
                    onClick={(event) => {
                      if (!on) event.preventDefault();
                    }}
                    className={`grid size-6 place-items-center rounded-full text-[0.8125rem] leading-none font-semibold transition-colors ${
                      current ? 'bg-graphite text-paper' : on ? 'text-steel hover:text-graphite' : 'text-hairline'
                    }`}
                  >
                    <span className="sr-only">Topics starting with </span>
                    {group.letter}
                  </a>
                </li>
              );
            })}
          </ul>
          {dragged ? (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed top-1/2 right-16 grid size-20 -translate-y-1/2 place-items-center rounded-full bg-graphite font-condensed text-5xl font-extrabold text-paper shadow-lg"
            >
              {dragged}
            </div>
          ) : null}
        </nav>

        <div ref={listRef} className="min-w-0 flex-1">
          {visible.length > 0 ? (
            visible.map((group) => (
              <section
                key={group.letter}
                id={anchorFor(group.letter)}
                data-letter={group.letter}
                aria-labelledby={`${id}-${anchorFor(group.letter)}`}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-x-6"
              >
                <h2
                  id={`${id}-${anchorFor(group.letter)}`}
                  className="sticky top-16 self-start bg-paper py-3 font-condensed text-5xl leading-none font-extrabold tracking-tight text-graphite sm:text-6xl"
                >
                  <span className="sr-only">Topics starting with </span>
                  {group.letter}
                </h2>
                <ul className="divide-y divide-hairline border-b border-hairline py-1">
                  {group.items.map((tag) => (
                    <li key={tag.name}>
                      {/* Tag names can contain spaces and symbols; the link must encode them. */}
                      <Link
                        href={`/tags/${encodeURIComponent(tag.name)}`}
                        prefetch={false}
                        className="-mx-3 flex min-h-12 items-center justify-between gap-4 rounded-screen-sm px-3 py-2 font-medium text-graphite transition-colors hover:bg-glass"
                      >
                        <span className="min-w-0 break-words">{tag.name}</span>
                        <span className="shrink-0 text-sm text-steel tabular-nums">
                          {tag.count}
                          <span className="sr-only"> {tag.count === 1 ? 'story' : 'stories'}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <p className="max-w-md py-6 text-lg text-pretty text-steel">
              No topic matches “{query.trim()}”. Try a brand or a model name, or{' '}
              <button
                type="button"
                onClick={() => setQuery('')}
                className="font-semibold text-graphite underline decoration-badge decoration-2 underline-offset-4"
              >
                clear the search
              </button>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
