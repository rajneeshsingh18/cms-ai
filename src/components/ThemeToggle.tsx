'use client';

import { Moon, Sun } from 'lucide-react';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { isTheme, THEME_COLORS, THEME_STORAGE_KEY, type Theme } from '@/lib/theme';

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.setAttribute('content', THEME_COLORS[theme]);
  }
}

/**
 * Re-renders when the theme changes, whoever changed it: this button, the OS
 * setting (while the reader has not chosen) or another tab.
 */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const followSystem = (): void => {
    if (!storedTheme()) applyTheme(systemTheme());
  };
  const followOtherTabs = (event: StorageEvent): void => {
    if (event.key === THEME_STORAGE_KEY) applyTheme(storedTheme() ?? systemTheme());
  };
  media.addEventListener('change', followSystem);
  window.addEventListener('storage', followOtherTabs);

  return () => {
    observer.disconnect();
    media.removeEventListener('change', followSystem);
    window.removeEventListener('storage', followOtherTabs);
  };
}

/**
 * A toggle button named "Dark theme". `aria-pressed` carries the state, so
 * the name never changes under a screen reader. Icons swap in CSS (the
 * `theme-dark:` variant), so they are right before hydration too.
 */
export default function ThemeToggle(): React.JSX.Element {
  // null on the server and during hydration: the theme is only known in the browser.
  const theme = useSyncExternalStore<Theme | null>(subscribe, currentTheme, () => null);

  useLayoutEffect(() => {
    // Same choice as the <head> script, worked out again rather than read back
    // from the DOM: if React ever re-renders the page on the client (a hydration
    // error, often caused by a browser extension) it strips data-theme from
    // <html>. A layout effect restores it before the browser paints.
    applyTheme(storedTheme() ?? systemTheme());
  }, []);

  const toggle = (): void => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the theme still changes for this page view.
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion && typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => applyTheme(next));
    } else {
      applyTheme(next);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === null ? undefined : theme === 'dark'}
      className="grid size-11 place-items-center rounded-full text-graphite transition-colors hover:bg-glass"
    >
      <Moon className="size-5 theme-dark:hidden" aria-hidden="true" />
      <Sun className="hidden size-5 theme-dark:block" aria-hidden="true" />
      <span className="sr-only">Dark theme</span>
    </button>
  );
}
