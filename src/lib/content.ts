/**
 * Pure text helpers shared by the data layer, server actions and tests.
 * Nothing here touches the network, the database or Next.js APIs.
 */

const ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

/** Decodes the handful of entities Tiptap and marked emit, plus numeric ones. */
function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower in ENTITY_MAP) return ENTITY_MAP[lower] as string;
    const code = lower.startsWith('#x')
      ? Number.parseInt(lower.slice(2), 16)
      : lower.startsWith('#')
        ? Number(lower.slice(1))
        : NaN;
    return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

/**
 * Converts rich-text HTML into plain text for excerpts, meta descriptions and
 * AI prompts. Block-level boundaries become spaces so words never fuse.
 */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/?(p|div|h[1-6]|li|ul|ol|br|blockquote|pre|tr|td|th|figure|figcaption)\b[^>]*>/gi, ' ')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Truncates at a word boundary and appends an ellipsis only when something was cut. */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const slice = text.slice(0, maxLength - 1);
  // The slice already ends on a word boundary when the next character is whitespace.
  if (/\s/.test(text.charAt(maxLength - 1))) return `${slice.replace(/[\s.,;:!?-]+$/, '')}…`;
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s.,;:!?-]+$/, '')}…`;
}

/** Card / meta excerpt: the author's meta description wins, otherwise the opening text. */
export function buildExcerpt(html: string, metaDescription?: string | null, maxLength = 160): string {
  const preferred = metaDescription?.trim();
  return truncate(preferred && preferred.length > 0 ? preferred : htmlToText(html), maxLength);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Reading time at 225 wpm, never less than one minute. */
export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.round(wordCount / 225));
}

/**
 * URL-safe slug. Accents are folded ("Café" -> "cafe"); titles with no Latin
 * characters fall back to "post" so a slug is never empty.
 */
export function slugify(title: string, maxLength = 80): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, maxLength)
    .replace(/-+$/, '');
  return slug || 'post';
}

/** Six random base-36 characters, from a CSPRNG so slugs are not guessable in sequence. */
export function randomSuffix(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join('');
}

/** Matches the original behaviour (`<slug>-<random>`) so existing URLs keep their shape. */
export function uniqueSlug(title: string, suffix: string = randomSuffix()): string {
  return `${slugify(title)}-${suffix}`;
}

export const MAX_TAGS_PER_POST = 10;
export const MAX_TAG_LENGTH = 40;

/** Parses "a, b, A ,c" into ["a", "b", "c"]: trimmed, de-duplicated case-insensitively, bounded. */
export function parseTagList(input: string | null | undefined): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of (input ?? '').split(',')) {
    const tag = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length === MAX_TAGS_PER_POST) break;
  }
  return tags;
}

/** Parses a page number from a route param or query string; null when it is not a positive integer. */
export function parsePageNumber(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{1,6}$/.test(raw)) return null;
  const page = Number(raw);
  return page >= 1 ? page : null;
}

export const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 100;

/** A search query from the URL: first value, whitespace collapsed, bounded. Empty when absent. */
export function normaliseSearchQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_SEARCH_LENGTH);
}

/** decodeURIComponent that never throws on malformed input (e.g. a stray "%"). */
export function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
