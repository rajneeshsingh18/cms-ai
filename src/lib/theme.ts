/**
 * Light/dark theme for the public site (ADR-013).
 *
 * The choice lives in localStorage. Until a reader picks one, the site follows
 * the operating system. `themeInitScript` runs in <head> before first paint,
 * so a dark page never flashes white; `ThemeToggle` changes it afterwards.
 */
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme';

/** Browser UI colour (address bar on mobile) for each theme: the `paper` token. */
export const THEME_COLORS: Record<Theme, string> = { light: '#ffffff', dark: '#0c0d10' };

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/**
 * Inline, blocking and dependency-free on purpose. Storage can throw (Safari
 * private mode, blocked cookies), in which case the page falls back to light.
 *
 * It also marks <html data-js> before first paint, for the `js:` CSS variant:
 * styles that only make sense when scripts run (phone page motion, ADR-018)
 * never apply to readers without JavaScript.
 */
export const themeInitScript = `(function(){var d=document.documentElement;d.dataset.js='';try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.dataset.theme=t}catch(e){d.dataset.theme='light'}})()`;
