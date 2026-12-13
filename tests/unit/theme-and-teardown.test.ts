import { describe, expect, it } from 'vitest';
import { TEARDOWN_PART_IDS, TEARDOWN_PARTS } from '@/lib/teardown';
import { isTheme, THEME_STORAGE_KEY, themeInitScript } from '@/lib/theme';

/** Runs the <head> script against fake browser globals and returns the data attributes it set. */
function runInitScript({
  stored,
  systemDark,
  storageThrows = false,
}: {
  stored?: string | null;
  systemDark: boolean;
  storageThrows?: boolean;
}): Record<string, string> {
  const documentElement = { dataset: {} as Record<string, string> };
  const localStorage = {
    getItem: (key: string) => {
      if (storageThrows) throw new Error('SecurityError');
      return key === THEME_STORAGE_KEY ? (stored ?? null) : null;
    },
  };
  const matchMedia = (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' && systemDark });
  new Function('document', 'localStorage', 'matchMedia', themeInitScript)(
    { documentElement },
    localStorage,
    matchMedia,
  );
  return documentElement.dataset;
}

describe('themeInitScript', () => {
  it('uses the stored choice over the system setting', () => {
    expect(runInitScript({ stored: 'light', systemDark: true }).theme).toBe('light');
    expect(runInitScript({ stored: 'dark', systemDark: false }).theme).toBe('dark');
  });

  it('follows the system until the reader chooses, ignoring junk values', () => {
    expect(runInitScript({ stored: null, systemDark: true }).theme).toBe('dark');
    expect(runInitScript({ stored: 'purple', systemDark: false }).theme).toBe('light');
  });

  it('falls back to light when storage is blocked', () => {
    expect(runInitScript({ systemDark: true, storageThrows: true }).theme).toBe('light');
  });

  it('marks the page as scripted before first paint, even when storage is blocked', () => {
    expect(runInitScript({ systemDark: false }).js).toBe('');
    expect(runInitScript({ systemDark: false, storageThrows: true }).js).toBe('');
  });

  it('recognises only the two themes', () => {
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
});

describe('teardown content', () => {
  it('lists every part once, in stacking order', () => {
    expect(TEARDOWN_PARTS.map((part) => part.id)).toEqual([...TEARDOWN_PART_IDS]);
  });

  it('gives every part a role, three checks, typical values and a search word', () => {
    for (const part of TEARDOWN_PARTS) {
      expect(part.role.length, part.id).toBeGreaterThan(20);
      expect(part.checks, part.id).toHaveLength(3);
      expect(part.typical.length, part.id).toBeGreaterThan(5);
      expect(part.query, part.id).toMatch(/^[a-z]+$/);
    }
  });
});
