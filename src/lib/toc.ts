import { htmlToText, slugify } from './content';

/**
 * Table of contents for long reviews.
 *
 * Pure string processing on HTML that `sanitizePostHtml` has already
 * normalised (it strips every `id` attribute, so the ids added here are the
 * only ones). Ids are `[a-z0-9-]` only, so they are safe inside the attribute.
 */

export interface TocEntry {
  id: string;
  text: string;
}

/** Element ids the article page already uses; a heading called "Main" must not steal the skip-link target. */
const RESERVED_IDS = ['main', 'mobile-menu', 'related-heading', 'share-heading', 'contents-heading'];

const H2 = /<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi;

/** "H2: The Verdict" → "The Verdict". AI drafts sometimes leave the heading level in the text. */
export function cleanHeadingLabel(text: string): string {
  return text.replace(/^h[1-6]\s*:\s*/i, '').trim();
}

/** Adds an `id` to every non-empty `<h2>` and returns the headings in document order. */
export function addHeadingAnchors(html: string): { html: string; toc: TocEntry[] } {
  const used = new Set(RESERVED_IDS);
  const toc: TocEntry[] = [];
  let position = 0;

  const anchored = html.replace(H2, (match, attributes: string | undefined, inner: string) => {
    position += 1;
    const text = cleanHeadingLabel(htmlToText(inner));
    if (!text) return match;

    // slugify falls back to "post" when nothing Latin is left (e.g. an emoji-only heading).
    const slug = slugify(text, 60);
    const base = slug === 'post' && !/post/i.test(text) ? `section-${position}` : slug;
    let id = base;
    for (let suffix = 2; used.has(id); suffix += 1) id = `${base}-${suffix}`;
    used.add(id);

    toc.push({ id, text });
    return `<h2${attributes ?? ''} id="${id}">${inner}</h2>`;
  });

  return { html: anchored, toc };
}
