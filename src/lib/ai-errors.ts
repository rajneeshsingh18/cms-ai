import 'server-only';
import { ApiError } from '@google/genai';

/**
 * Sorts Gemini failures for the admin's AI tools (the phone form's AI fill and
 * the post editor's helpers). Trying again cannot fix a key that Google
 * refuses, so the admin is told to check the key instead. Timeouts, network
 * errors, rate limits (429) and server errors (5xx) can pass on a retry, so
 * each tool keeps its own "try again" message for them.
 */

/** Shown to the admin when Google refuses the API key. */
export const AI_KEY_REJECTED_MESSAGE =
  'Google rejected the AI key. Check GEMINI_API_KEY in the server environment, then restart the site.';

/**
 * True when Google refused the API key itself. The SDK reports a non-2xx
 * answer as an `ApiError` whose `status` is the HTTP status and whose message
 * is Google's JSON error. A refused key is a 400 with reason API_KEY_INVALID
 * (wrong or expired key), a 401, or a 403 / PERMISSION_DENIED (restricted key,
 * API turned off for the project).
 */
export function isAiKeyRejected(error: unknown): boolean {
  if (!isApiError(error)) return false;
  const { status, message } = error;
  if (status === 401 || status === 403 || message.includes('PERMISSION_DENIED')) return true;
  return status === 400 && message.includes('API_KEY_INVALID');
}

/** The name check also matches an `ApiError` from a second copy of the SDK (another bundle), whose class differs. */
function isApiError(error: unknown): error is ApiError {
  if (error instanceof ApiError) return true;
  return (
    error instanceof Error && error.name === 'ApiError' && typeof (error as { status?: unknown }).status === 'number'
  );
}
