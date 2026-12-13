import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '@/lib/rate-limit';

describe('createRateLimiter (token bucket)', () => {
  it('allows a burst up to capacity, then rejects', () => {
    const limit = createRateLimiter({ capacity: 3, refillPerMinute: 60 });
    const t = 1_000_000;
    expect([limit('a', t), limit('a', t), limit('a', t)].every((r) => r.success)).toBe(true);
    const blocked = limit('a', t);
    expect(blocked.success).toBe(false);
    expect(blocked.retryAfterMs).toBe(1_000);
  });

  it('refills over time', () => {
    const limit = createRateLimiter({ capacity: 1, refillPerMinute: 60 });
    expect(limit('a', 0).success).toBe(true);
    expect(limit('a', 500).success).toBe(false);
    expect(limit('a', 1_600).success).toBe(true);
  });

  it('tracks keys independently', () => {
    const limit = createRateLimiter({ capacity: 1, refillPerMinute: 1 });
    expect(limit('a', 0).success).toBe(true);
    expect(limit('b', 0).success).toBe(true);
    expect(limit('a', 0).success).toBe(false);
  });

  it('evicts the least recently used key when full', () => {
    const limit = createRateLimiter({ capacity: 1, refillPerMinute: 1, maxKeys: 2 });
    limit('a', 0);
    limit('b', 0);
    limit('c', 0); // evicts "a"
    expect(limit('a', 0).success).toBe(true); // fresh bucket
    expect(limit('c', 0).success).toBe(false);
  });
});
