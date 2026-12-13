import { describe, expect, it } from 'vitest';
import { isAllowedAdmin } from '@/lib/admin-policy';
import { parseEnv } from '@/lib/env';

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', NODE_ENV: 'production' };

describe('parseEnv', () => {
  it('requires a postgres DATABASE_URL', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'mysql://x' })).toThrow(/postgres/);
  });

  it('parses ADMIN_USER_IDS into a trimmed list', () => {
    const { env } = parseEnv({ ...base, ADMIN_USER_IDS: ' user_1 , ,user_2' });
    expect(env.ADMIN_USER_IDS).toEqual(['user_1', 'user_2']);
  });

  it('accepts legacy NEXT_PUBLIC_ names with a deprecation warning', () => {
    const { env, warnings } = parseEnv({ ...base, NEXT_PUBLIC_GEMINI_API_KEY: 'legacy', ADMIN_USER_IDS: 'u' });
    expect(env.GEMINI_API_KEY).toBe('legacy');
    expect(warnings.some((w) => w.includes('NEXT_PUBLIC_GEMINI_API_KEY is deprecated'))).toBe(true);
  });

  it('prefers the new name over the legacy one', () => {
    const { env } = parseEnv({ ...base, GEMINI_API_KEY: 'new', NEXT_PUBLIC_GEMINI_API_KEY: 'old' });
    expect(env.GEMINI_API_KEY).toBe('new');
  });

  it('treats blank values as unset and applies defaults', () => {
    const { env } = parseEnv({ ...base, GEMINI_MODEL: '  ', CLERK_SECRET_KEY: '' });
    expect(env.GEMINI_MODEL).toBe('gemini-2.5-flash');
    expect(env.CLERK_SECRET_KEY).toBeUndefined();
  });

  it('validates Clerk key prefixes', () => {
    expect(() => parseEnv({ ...base, CLERK_SECRET_KEY: 'pk_wrong' })).toThrow(/sk_/);
  });

  it('takes an Amazon Associates tracking ID, blank for none, and refuses anything else', () => {
    const admin = { ...base, ADMIN_USER_IDS: 'u' };
    expect(parseEnv({ ...admin, AMAZON_ASSOCIATE_TAG: 'myblog-21' }).env.AMAZON_ASSOCIATE_TAG).toBe('myblog-21');
    expect(parseEnv({ ...admin, AMAZON_ASSOCIATE_TAG: '' }).env.AMAZON_ASSOCIATE_TAG).toBeUndefined();
    expect(() => parseEnv({ ...admin, AMAZON_ASSOCIATE_TAG: 'https://amazon.in/?tag=x' })).toThrow(
      /AMAZON_ASSOCIATE_TAG/,
    );
  });

  it('warns when production has no admin allow-list', () => {
    expect(parseEnv(base).warnings.join(' ')).toMatch(/ADMIN_USER_IDS is empty/);
  });
});

describe('isAllowedAdmin', () => {
  it('denies signed-out callers', () => {
    expect(isAllowedAdmin(null, ['u1'], 'production')).toBe(false);
    expect(isAllowedAdmin(undefined, [], 'development')).toBe(false);
  });
  it('enforces the allow-list when set', () => {
    expect(isAllowedAdmin('u1', ['u1'], 'production')).toBe(true);
    expect(isAllowedAdmin('u2', ['u1'], 'production')).toBe(false);
    expect(isAllowedAdmin('u2', ['u1'], 'development')).toBe(false);
  });
  it('fails closed in production with an empty allow-list, open in development', () => {
    expect(isAllowedAdmin('anyone', [], 'production')).toBe(false);
    expect(isAllowedAdmin('anyone', [], 'development')).toBe(true);
  });
});
