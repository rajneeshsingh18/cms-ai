/**
 * In-memory token-bucket rate limiter.
 *
 * Scope and limits (ADR-007): state lives in the server process, so on
 * serverless each warm instance has its own buckets. That is adequate for the
 * current threat model: most limited endpoints require an admin session, and
 * the goal is to stop a runaway client from burning Gemini quota or Cloudinary
 * credits. The two public write endpoints, the contact form (ADR-012) and
 * reader reviews (ADR-020), also have a honeypot field and a per-instance
 * ceiling, and reviews are moderated before they appear. Their per-client keys
 * come from clientAddress() (src/lib/client-address.ts): an IPv4 address or an
 * IPv6 /64, read only from what trusted proxies wrote. If spam gets through
 * or more public endpoints (comments, newsletter) are added, swap the store
 * for Upstash Redis behind this same interface.
 */

export interface RateLimitResult {
  success: boolean;
  /** Tokens left after this call. */
  remaining: number;
  /** Milliseconds until at least one token is available again. */
  retryAfterMs: number;
}

export interface RateLimiterOptions {
  /** Burst size: requests allowed back-to-back. */
  capacity: number;
  /** Sustained rate. */
  refillPerMinute: number;
  /** Upper bound on tracked keys, to cap memory under key-spraying. */
  maxKeys?: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export type RateLimiter = (key: string, now?: number) => RateLimitResult;

export function createRateLimiter({ capacity, refillPerMinute, maxKeys = 5_000 }: RateLimiterOptions): RateLimiter {
  const buckets = new Map<string, Bucket>();
  const refillPerMs = refillPerMinute / 60_000;

  return (key, now = Date.now()) => {
    const existing = buckets.get(key);
    const elapsed = existing ? Math.max(0, now - existing.updatedAt) : 0;
    const tokens = existing ? Math.min(capacity, existing.tokens + elapsed * refillPerMs) : capacity;

    // Re-insert to keep Map iteration order = least recently used first.
    buckets.delete(key);
    if (buckets.size >= maxKeys) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }

    if (tokens >= 1) {
      buckets.set(key, { tokens: tokens - 1, updatedAt: now });
      return { success: true, remaining: Math.floor(tokens - 1), retryAfterMs: 0 };
    }
    buckets.set(key, { tokens, updatedAt: now });
    return { success: false, remaining: 0, retryAfterMs: Math.ceil((1 - tokens) / refillPerMs) };
  };
}

/** AI generation: 5 back-to-back, then one every 6 seconds per admin. */
export const aiRateLimiter = createRateLimiter({ capacity: 5, refillPerMinute: 10 });
/** Image uploads: 10 back-to-back, then 20 per minute per admin. */
export const uploadRateLimiter = createRateLimiter({ capacity: 10, refillPerMinute: 20 });
/**
 * Public contact form: 3 messages back-to-back, then one every 10 minutes per
 * client IP, plus a per-instance ceiling so rotating IPs cannot flood the
 * inbox. In-memory, so per serverless instance (see the note at the top).
 */
export const contactRateLimiter = createRateLimiter({ capacity: 3, refillPerMinute: 0.1 });
export const contactGlobalRateLimiter = createRateLimiter({ capacity: 30, refillPerMinute: 1 });
/**
 * Public reader reviews on phone pages (ADR-020), the second public write
 * endpoint: 3 reviews back-to-back, then one every 10 minutes per client IP,
 * plus a per-instance ceiling so rotating IPs cannot flood the moderation
 * queue. Keys are prefixed `review:` so a shared store (see the note at the
 * top) keeps them apart from the contact form's. Every review is also held
 * for moderation, so these limits only protect the queue, not the pages.
 */
export const reviewRateLimiter = createRateLimiter({ capacity: 3, refillPerMinute: 0.1 });
export const reviewGlobalRateLimiter = createRateLimiter({ capacity: 30, refillPerMinute: 1 });
/** JSON API writes: per admin. */
export const apiRateLimiter = createRateLimiter({ capacity: 30, refillPerMinute: 60 });
