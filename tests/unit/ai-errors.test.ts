import { ApiError } from '@google/genai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateMetaDescriptionAction } from '@/app/(admin)/posts/actions';
import { AI_KEY_REJECTED_MESSAGE, isAiKeyRejected } from '@/lib/ai-errors';
import { logger } from '@/lib/logger';

/*
 * Sorting Gemini failures: a key Google refuses is not worth a retry, the rest
 * may be. Errors are built the way @google/genai builds them (an ApiError with
 * the HTTP status, and Google's JSON error body as the message), so nothing
 * here touches the network. The post editor's actions use the same classifier
 * as the phone form (tests/unit/phones-admin.test.ts covers that one).
 */

const mocks = vi.hoisted(() => ({ generateText: vi.fn(), users: 0 }));

// A different admin per call, so the AI rate limiter (5 calls per user) never trips.
vi.mock('@/lib/auth', () => ({ getAdminSession: async () => ({ userId: `user_${(mocks.users += 1)}` }) }));
vi.mock('@/lib/gemini', () => ({
  AiNotConfiguredError: class AiNotConfiguredError extends Error {},
  generateText: mocks.generateText,
  generateHtml: vi.fn(),
}));
vi.mock('@/lib/logger', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ prisma: {} }));
vi.mock('@/lib/revalidate', () => ({ revalidateAdminViews: vi.fn(), revalidatePublicContent: vi.fn() }));
vi.mock('cloudinary', () => ({ v2: {} }));

beforeEach(() => {
  vi.resetAllMocks();
});

/** What the SDK throws for a non-2xx answer (throwErrorIfNotOK in @google/genai). */
function apiError(code: number, status: string, message: string, reason?: string): ApiError {
  const details = reason
    ? [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason, domain: 'googleapis.com' }]
    : undefined;
  return new ApiError({ status: code, message: JSON.stringify({ error: { code, message, status, details } }) });
}

const KEY_NOT_VALID = apiError(
  400,
  'INVALID_ARGUMENT',
  'API key not valid. Please pass a valid API key.',
  'API_KEY_INVALID',
);

describe('isAiKeyRejected', () => {
  it('recognises a key Google refuses', () => {
    const refused = [
      KEY_NOT_VALID,
      apiError(400, 'INVALID_ARGUMENT', 'API key expired. Please renew the API key.', 'API_KEY_INVALID'),
      apiError(401, 'UNAUTHENTICATED', 'Request had invalid authentication credentials.'),
      apiError(403, 'PERMISSION_DENIED', "Method doesn't allow unregistered callers."),
      apiError(403, 'PERMISSION_DENIED', 'The API has not been used in this project.', 'SERVICE_DISABLED'),
    ];
    for (const error of refused) expect(isAiKeyRejected(error), error.message).toBe(true);
  });

  it('does not blame the key for other failures', () => {
    const others: unknown[] = [
      apiError(400, 'INVALID_ARGUMENT', 'Request contains an invalid argument.'),
      apiError(400, 'FAILED_PRECONDITION', 'User location is not supported for the API use.'),
      apiError(429, 'RESOURCE_EXHAUSTED', 'Resource has been exhausted (e.g. check quota).'),
      apiError(500, 'INTERNAL', 'An internal error has occurred.'),
      apiError(503, 'UNAVAILABLE', 'The model is overloaded. Please try again later.'),
      apiError(504, 'DEADLINE_EXCEEDED', 'Deadline exceeded.'),
      // The SDK's 60 s timeout aborts the fetch; a dropped connection fails it.
      new DOMException('This operation was aborted', 'AbortError'),
      new TypeError('fetch failed'),
    ];
    for (const error of others) expect(isAiKeyRejected(error), String(error)).toBe(false);
  });

  it('needs an API error, not just the words', () => {
    expect(isAiKeyRejected(new Error('API_KEY_INVALID'))).toBe(false);
    expect(isAiKeyRejected({ status: 401, message: 'API_KEY_INVALID' })).toBe(false);
    expect(isAiKeyRejected('API_KEY_INVALID')).toBe(false);
    expect(isAiKeyRejected(null)).toBe(false);
    expect(isAiKeyRejected(undefined)).toBe(false);
  });

  it('also recognises an ApiError from a second copy of the SDK', () => {
    const copy = Object.assign(new Error('{"error":{"code":401}}'), { name: 'ApiError', status: 401 });
    expect(copy).not.toBeInstanceOf(ApiError);
    expect(isAiKeyRejected(copy)).toBe(true);
  });

  it('tells the admin what to check instead of asking for a retry', () => {
    expect(AI_KEY_REJECTED_MESSAGE).toContain('GEMINI_API_KEY');
    expect(AI_KEY_REJECTED_MESSAGE.toLowerCase()).not.toContain('try again');
  });
});

describe('post editor AI actions', () => {
  const content = '<p>A long enough post about phones and their cameras.</p>';

  it('say the key was rejected, under their own log event', async () => {
    mocks.generateText.mockRejectedValue(KEY_NOT_VALID);
    expect(await generateMetaDescriptionAction(content)).toEqual({ error: AI_KEY_REJECTED_MESSAGE });
    expect(logger.error).toHaveBeenCalledWith('ai.key_rejected', expect.objectContaining({ task: 'meta_description' }));
    expect(logger.error).not.toHaveBeenCalledWith('ai.request_failed', expect.anything());
  });

  it('keep asking for a retry when the service fails', async () => {
    mocks.generateText.mockRejectedValue(apiError(503, 'UNAVAILABLE', 'The model is overloaded.'));
    expect(await generateMetaDescriptionAction(content)).toEqual({ error: 'The AI request failed. Please try again.' });
    expect(logger.error).toHaveBeenCalledWith(
      'ai.request_failed',
      expect.objectContaining({ task: 'meta_description' }),
    );
  });
});
