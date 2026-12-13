import type { StoreLink } from './types';

/**
 * Amazon affiliate links (the Associates programme, amazon.in).
 *
 * What the programme's operating agreement asks of a site, and where each
 * rule lives here:
 * - Links carry the site's tracking ID as `tag=`. It is added when a page
 *   renders ({@link tagStores} from `AMAZON_ASSOCIATE_TAG`), never stored, so
 *   changing the ID re-tags every page, and the admin refuses a pasted link
 *   that already carries a tag, which would credit someone else.
 * - The statement in {@link AMAZON_DISCLOSURE} is shown wherever Amazon links
 *   appear (the prices section) and on the terms page.
 * - An Amazon price may be shown only when it comes from Amazon's Product
 *   Advertising API and is under a day old. The site has no such feed, so an
 *   Amazon store link never shows a price: the write schema refuses one and
 *   the stored-row reader drops one. The link says "Check price on Amazon".
 * - Links go straight to Amazon (no redirect through this site, no shortener
 *   other than Amazon's own) and are `rel="sponsored"`.
 *
 * Pasted product URLs are long: a name slug, a `/ref=` segment and a dozen
 * tracking parameters. {@link canonicalAmazonUrl} keeps the product
 * (`/dp/ASIN`) and the parameters that choose an offer, and drops the rest.
 */

export const AMAZON_DISCLOSURE = 'As an Amazon Associate we earn from qualifying purchases.';

/** An Associates tracking ID: a name and a two-digit marketplace suffix (India is 21). */
export const AMAZON_TAG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,36}-[0-9]{2}$/i;

/** Amazon Standard Identification Numbers are ten characters: B0… for most products, ISBN-10 digits for books. */
export const ASIN_PATTERN = /^[A-Z0-9]{10}$/;

const INDIA_HOSTS = new Set(['amazon.in', 'www.amazon.in']);
const SHORT_LINK_HOSTS = new Set(['amzn.in', 'amzn.to', 'amzn.eu', 'amzn.asia']);
/** amazon.in, amazon.com, amazon.co.uk, amazon.com.au…, with any subdomain; not amazon.in.example.com. */
const MARKETPLACE_HOST = /^(?:[a-z0-9-]+\.)*amazon\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/;

/**
 * Parameters Amazon adds for its own tracking, search context and other
 * people's affiliate credit. `th`, `psc` (the chosen variation), `smid` and
 * `m` (the chosen seller) stay: they decide what the reader lands on.
 */
const DROPPED_PARAMS = new Set([
  'tag',
  'ref',
  'ref_',
  'ref_src',
  'linkCode',
  'linkId',
  'camp',
  'creative',
  'creativeASIN',
  'ascsubtag',
  'qid',
  'sr',
  'keywords',
  'crid',
  'sprefix',
  'dib',
  'dib_tag',
  '_encoding',
  'content-id',
  'ie',
  'pd_rd_i',
  'pd_rd_r',
  'pd_rd_w',
  'pd_rd_wg',
  'pf_rd_i',
  'pf_rd_m',
  'pf_rd_p',
  'pf_rd_r',
  'pf_rd_s',
  'pf_rd_t',
]);

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Whether a URL points at an Amazon store (any marketplace) or one of Amazon's own short links. */
export function isAmazonUrl(url: string): boolean {
  const host = parse(url)?.hostname.toLowerCase();
  if (!host) return false;
  return SHORT_LINK_HOSTS.has(host) || MARKETPLACE_HOST.test(host);
}

/** The ASIN in an Amazon product URL (`/dp/ASIN`, `/gp/product/ASIN`, `/gp/aw/d/ASIN`), or null. */
export function amazonAsin(url: string): string | null {
  const parsed = parse(url);
  if (!parsed || !isAmazonUrl(url)) return null;
  const match = /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?=[/?#]|$)/i.exec(parsed.pathname);
  return match ? (match[1] as string).toUpperCase() : null;
}

/** The affiliate tag a pasted Amazon link carries, or null: the admin refuses one, as the site adds its own. */
export function amazonTagIn(url: string): string | null {
  const parsed = parse(url);
  if (!parsed || !isAmazonUrl(url)) return null;
  const tag = parsed.searchParams.get('tag')?.trim();
  return tag ? tag : null;
}

/** A bare ASIN typed into the link field becomes the amazon.in product URL; anything else returns null. */
export function asinToUrl(value: string): string | null {
  const asin = value.trim().toUpperCase();
  return ASIN_PATTERN.test(asin) ? `https://www.amazon.in/dp/${asin}` : null;
}

/**
 * The same Amazon product page without the name slug, the `/ref=` segment or
 * tracking parameters. Non-Amazon URLs and Amazon's short links come back
 * unchanged; so does an Amazon page with no ASIN (a search, a store front),
 * apart from its tracking parameters.
 */
export function canonicalAmazonUrl(url: string): string {
  const parsed = parse(url);
  if (!parsed || !isAmazonUrl(url) || SHORT_LINK_HOSTS.has(parsed.hostname.toLowerCase())) return url;
  const asin = amazonAsin(url);
  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams) {
    if (!DROPPED_PARAMS.has(key)) kept.append(key, value);
  }
  const path = asin ? `/dp/${asin}` : parsed.pathname.replace(/\/ref=[^/]*$/i, '') || '/';
  const query = kept.toString();
  return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${path}${query ? `?${query}` : ''}`;
}

/**
 * The link a page renders: the canonical URL with `tag=` added, when the link
 * is an amazon.in page and a tracking ID is configured. Other marketplaces are
 * left untagged (an Indian ID earns nothing there), and other stores untouched.
 */
export function affiliateUrl(url: string, tag: string | undefined): string {
  const canonical = canonicalAmazonUrl(url);
  const parsed = parse(canonical);
  if (!tag || !parsed || !INDIA_HOSTS.has(parsed.hostname.toLowerCase())) return canonical;
  parsed.searchParams.set('tag', tag);
  return parsed.toString();
}

/** Store links as the page shows them: Amazon links tagged, every other link as saved. */
export function tagStores(stores: readonly StoreLink[], tag: string | undefined): StoreLink[] {
  return stores.map((store) => (isAmazonUrl(store.url) ? { ...store, url: affiliateUrl(store.url, tag) } : store));
}

/** The first Amazon store link, for the hero's "Check price on Amazon" button. */
export function amazonStore(stores: readonly StoreLink[]): StoreLink | undefined {
  return stores.find((store) => isAmazonUrl(store.url));
}
