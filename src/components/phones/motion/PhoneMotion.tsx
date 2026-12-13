'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** The reader's first sign of life. Lighthouse and readers who never scroll download no motion code. */
const START_EVENTS = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Lazy GSAP motion for a phone page (ADR-018). Render once per page, after
 * the content; it finds its targets through the attributes in ./contract.ts
 * and the scroll story's data-story-* attributes (see ./runtime.ts).
 *
 * The page is complete without it. Nothing loads for readers who prefer
 * reduced motion; for everyone else gsap, ScrollTrigger and ./runtime are
 * fetched together on the first scroll, wheel, touch, click or key press.
 * Unmounting (navigation, Fast Refresh, StrictMode's second pass) restores
 * the server-rendered page and removes every listener and trigger.
 */
export default function PhoneMotion(): null {
  // A new phone page reuses this component when only the slug changes: start again for its content.
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let disposed = false;
    let stop: (() => void) | undefined;
    const listeners = new AbortController();

    const start = (): void => {
      listeners.abort();
      Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('./runtime')])
        .then(([{ gsap }, { ScrollTrigger }, { startPhoneMotion }]) => {
          if (disposed) return;
          stop = startPhoneMotion(gsap, ScrollTrigger, document.getElementById('main') ?? document.body);
        })
        .catch(() => {
          // Offline or a failed chunk: motion is an enhancement, the page is already complete.
        });
    };

    for (const type of START_EVENTS) {
      window.addEventListener(type, start, { once: true, passive: true, signal: listeners.signal });
    }
    return () => {
      disposed = true;
      listeners.abort();
      stop?.();
    };
  }, [pathname]);

  return null;
}
