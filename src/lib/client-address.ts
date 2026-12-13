import { logger } from './logger';

/**
 * The client address that the public forms' rate limits key on: the contact
 * form (ADR-012) and reader reviews (ADR-020). It is only ever a key for the
 * in-memory limiter (src/lib/rate-limit.ts), never stored or logged.
 *
 * Every proxy appends to X-Forwarded-For, so only its right-hand end can be
 * trusted: anything further left is whatever the client sent. Vercel replaces
 * the header with the address it saw, and a CDN (Cloudflare, CloudFront,
 * Fastly) or nginx appends the address that connected to it, so by default
 * the last entry is the client. TRUSTED_PROXY_HOPS counts the entries the
 * proxies append (2 for a CDN plus nginx, or for Google Cloud's external load
 * balancer alone, which adds two). That only holds while the origin accepts
 * traffic from its proxy alone: Next.js fills the header from the socket only
 * when it is missing, so a client that reaches the app directly can write it
 * (PROJECT_DOCUMENTATION.md §12).
 */

/** The key for requests with no usable address: they share one bucket. */
export const UNKNOWN_CLIENT = 'unknown';

const DEFAULT_PROXY_HOPS = 1;
const MAX_PROXY_HOPS = 10;

/** TRUSTED_PROXY_HOPS as a whole number from 1 to 10, or null for anything else (unset included). */
export function parseProxyHops(value: string | undefined): number | null {
  const text = value?.trim() ?? '';
  if (!/^\d+$/.test(text)) return null;
  const hops = Number(text);
  return hops >= 1 && hops <= MAX_PROXY_HOPS ? hops : null;
}

let warnedAboutHops = false;

/** The configured hop count: 1 unless TRUSTED_PROXY_HOPS is a whole number from 1 to 10. */
export function trustedProxyHops(value: string | undefined = process.env.TRUSTED_PROXY_HOPS): number {
  const hops = parseProxyHops(value);
  // Once per process: a value that is set but ignored is a misconfiguration worth seeing in the logs.
  if (hops === null && value?.trim() && !warnedAboutHops) {
    warnedAboutHops = true;
    logger.warn('client_address.proxy_hops_ignored', {
      fix: 'Set TRUSTED_PROXY_HOPS to a whole number from 1 to 10. Using 1 until then.',
    });
  }
  return hops ?? DEFAULT_PROXY_HOPS;
}

/**
 * The address to rate-limit a request by: the X-Forwarded-For entry `hops`
 * places from the right, or UNKNOWN_CLIENT when that entry is not an address.
 * X-Real-IP counts only when there is no X-Forwarded-For header at all: behind
 * a proxy that did not set it, a client could have sent it. See
 * normaliseAddress for the form of the key.
 */
export function clientAddress(headers: Pick<Headers, 'get'>, hops: number = trustedProxyHops()): string {
  // Only 1 to 10: NaN, say, would index from the left, the one end a client controls.
  const trusted = Number.isInteger(hops) && hops >= 1 && hops <= MAX_PROXY_HOPS ? hops : DEFAULT_PROXY_HOPS;
  const header = headers.get('x-forwarded-for');
  if (header === null) return normaliseAddress(headers.get('x-real-ip') ?? '') ?? UNKNOWN_CLIENT;
  const chain = header
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  // Fewer entries than hops: the request skipped a proxy, so the first entry is as far back as the chain goes.
  const forwarded = chain.at(Math.max(0, chain.length - trusted));
  return (forwarded === undefined ? null : normaliseAddress(forwarded)) ?? UNKNOWN_CLIENT;
}

/**
 * An address as a rate-limit key, or null when it is not an IP address. A
 * port ([2001:db8::1]:443, 203.0.113.7:51234) and an IPv6 zone are dropped.
 * IPv4-mapped IPv6 (::ffff:a.b.c.d, how a dual-stack Node server reports an
 * IPv4 peer) and the NAT64 well-known prefix (64:ff9b::a.b.c.d, RFC 6052)
 * become plain IPv4. Any other IPv6 address becomes its /64,
 * written as in RFC 5952: one subscriber usually gets a whole /64, so moving
 * around inside it must not earn a fresh bucket.
 */
export function normaliseAddress(value: string): string | null {
  const text = withoutPort(value.trim());
  if (!text.includes(':')) return parseIPv4(text)?.join('.') ?? null;
  const groups = parseIPv6(text);
  if (!groups) return null;
  const mapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
  const nat64 = groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 6).every((group) => group === 0);
  if (mapped || nat64) {
    return [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join('.');
  }
  // The last 64 bits are zero, so `::` always shortens the zero groups at the end of the prefix.
  const network = groups.slice(0, 4);
  while (network.length > 0 && network[network.length - 1] === 0) network.pop();
  return `${network.map((group) => group.toString(16)).join(':')}::/64`;
}

/** [2001:db8::1]:443 → 2001:db8::1 and 203.0.113.7:51234 → 203.0.113.7; anything else unchanged. */
function withoutPort(text: string): string {
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(text);
  if (bracketed) return bracketed[1];
  const ipv4 = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(text);
  return ipv4 ? ipv4[1] : text;
}

/** A dotted-quad IPv4 address as its four octets, or null. Leading zeros are refused, as by Node's net.isIP. */
function parseIPv4(text: string): number[] | null {
  const parts = text.split('.');
  if (parts.length !== 4 || !parts.every((part) => /^(?:0|[1-9]\d{0,2})$/.test(part))) return null;
  const octets = parts.map(Number);
  return octets.every((octet) => octet <= 255) ? octets : null;
}

/** An IPv6 address (compressed, with a zone or an IPv4 tail) as its eight 16-bit groups, or null. */
function parseIPv6(text: string): number[] | null {
  let address = text.replace(/%[\w.:-]+$/, '');
  const lastColon = address.lastIndexOf(':');
  const tail = address.slice(lastColon + 1);
  if (tail.includes('.')) {
    // An IPv4 tail (::ffff:192.0.2.1) stands for the last two groups.
    const octets = parseIPv4(tail);
    if (!octets) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    address = `${address.slice(0, lastColon + 1)}${high}:${low}`;
  }
  const halves = address.split('::');
  if (halves.length > 2) return null;
  const head = hexGroups(halves[0]);
  const rest = halves.length === 2 ? hexGroups(halves[1]) : [];
  if (!head || !rest) return null;
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1) return missing === 0 ? head : null;
  // `::` stands for one or more zero groups.
  return missing >= 1 ? [...head, ...new Array<number>(missing).fill(0), ...rest] : null;
}

/** 'db8:0:1' → [0xdb8, 0, 1] and '' → []; null if any group is not 1 to 4 hex digits. */
function hexGroups(part: string): number[] | null {
  if (part === '') return [];
  const groups = part.split(':');
  if (!groups.every((group) => /^[\da-f]{1,4}$/i.test(group))) return null;
  return groups.map((group) => Number.parseInt(group, 16));
}
