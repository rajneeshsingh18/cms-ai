import sanitizeHtml from 'sanitize-html';

/**
 * Allow-list HTML sanitiser for post bodies.
 *
 * Why on the server and not with DOMPurify in the browser: posts are rendered
 * as static HTML, so sanitising once at write time and again at render time
 * (for rows saved before this existed) costs nothing per visitor and adds no
 * client JavaScript. The allow-list matches what the Tiptap editor, the
 * markdown converter and the affiliate generator can produce.
 */

const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'mark',
  'sub',
  'sup',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'span',
  'div',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
];

const SAFE_REL = new Set(['noopener', 'noreferrer', 'nofollow', 'sponsored', 'ugc']);
const CSS_LENGTH = /^\d{1,3}(\.\d+)?(px|rem|em|%)?(\s+\d{1,3}(\.\d+)?(px|rem|em|%)?){0,3}$/;
const CSS_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i;

const baseOptions: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
    ol: ['start'],
    code: ['class'],
    '*': ['style'],
  },
  // Only the inline styles the editor (text-align) and the affiliate CTA button use.
  allowedStyles: {
    '*': { 'text-align': [/^(left|right|center|justify)$/] },
    a: {
      display: [/^(inline-block|block|inline)$/],
      padding: [CSS_LENGTH],
      'background-color': [CSS_COLOR],
      color: [CSS_COLOR],
      'text-decoration': [/^(none|underline)$/],
      'border-radius': [CSS_LENGTH],
    },
  },
  allowedClasses: { code: [/^language-[\w-]+$/] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tagName, attribs) => {
      const rel = new Set((attribs.rel ?? '').split(/\s+/).filter((token) => SAFE_REL.has(token)));
      if (attribs.target === '_blank') {
        rel.add('noopener');
        rel.add('noreferrer');
      } else {
        delete attribs.target;
      }
      return { tagName, attribs: rel.size ? { ...attribs, rel: [...rel].join(' ') } : attribs };
    },
  },
};

export interface SanitizeOptions {
  /**
   * Render-time only: the article title is the page's single <h1>, so headings
   * inside the body are shifted down one level. Stored content is untouched.
   */
  demoteH1?: boolean;
  /** Render-time only: body images load lazily and decode off the main thread. */
  lazyImages?: boolean;
}

/** Returns sanitised HTML. Safe to pass to `dangerouslySetInnerHTML`. */
export function sanitizePostHtml(html: string, options: SanitizeOptions = {}): string {
  const transformTags: sanitizeHtml.IOptions['transformTags'] = { ...baseOptions.transformTags };
  const allowedAttributes = { ...(baseOptions.allowedAttributes as Record<string, string[]>) };

  if (options.demoteH1) transformTags.h1 = 'h2';
  if (options.lazyImages) {
    allowedAttributes.img = [...(allowedAttributes.img ?? []), 'loading', 'decoding'];
    transformTags.img = (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, loading: 'lazy', decoding: 'async' },
    });
  }

  return sanitizeHtml(html, { ...baseOptions, allowedAttributes, transformTags });
}
