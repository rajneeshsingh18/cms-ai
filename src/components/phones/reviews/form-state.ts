import { READER_REVIEW_LIMITS } from '@/lib/phones/types';

/**
 * The reader-review form's vocabulary, shared by the form (client) and its
 * Server Action (ADR-020). Deliberately free of zod, so the form's JavaScript
 * stays small: the same split as src/lib/contact.ts.
 */

/** In page order: after a failed submit, focus moves to the first of these with an error. */
export const REVIEW_FIELDS = ['rating', 'title', 'body', 'name'] as const;
export type ReviewField = (typeof REVIEW_FIELDS)[number];

export interface ReviewFormState {
  status: 'idle' | 'success' | 'error';
  /** Form-level message, announced in a live region. */
  message?: string;
  fieldErrors?: Partial<Record<ReviewField, string>>;
  /** What was submitted, so the fields keep their text when React resets the form after the action. */
  values?: Partial<Record<ReviewField, string>>;
}

export const INITIAL_REVIEW_FORM_STATE: ReviewFormState = { status: 'idle' };

/** A send that failed on the way (offline, a proxy error): the text is still in the form, so one press resends it. */
export const SEND_FAILED_MESSAGE =
  'Your review could not be sent. Your text is still here: check your connection, then send it again.';

/** A deploy since the page loaded: this copy of the page can no longer reach the action, so only a reload helps. */
export const PAGE_UPDATED_MESSAGE =
  'This page has been updated since you opened it, so your review could not be sent. Copy your text, reload the page, then paste it back and send it.';

/** What the reader has in the visible fields, read from the form; anything missing becomes ''. */
export function reviewFormValues(formData: FormData): Partial<Record<ReviewField, string>> {
  const values: Partial<Record<ReviewField, string>> = {};
  for (const name of REVIEW_FIELDS) {
    const value = formData.get(name);
    values[name] = typeof value === 'string' ? value : '';
  }
  return values;
}

/**
 * The form's state after a send failed before the action could answer: an
 * error with the reader's text, as after a failed validation, so the fields
 * are refilled and focus moves to the message.
 */
export function failedSendState(values: Partial<Record<ReviewField, string>>, pageUpdated: boolean): ReviewFormState {
  return { status: 'error', message: pageUpdated ? PAGE_UPDATED_MESSAGE : SEND_FAILED_MESSAGE, values };
}

const grouped = new Intl.NumberFormat('en-IN');
const characters = (n: number): string => `${grouped.format(n)} ${n === 1 ? 'character' : 'characters'}`;

/**
 * The live status under the review box. Below the minimum it counts what is
 * still needed (spaces at the ends do not count, as on the server); after
 * that, what is left before the limit.
 */
export function bodyLengthHint(text: string): string {
  const { bodyMin, bodyMax } = READER_REVIEW_LIMITS;
  const written = text.trim().length;
  if (written === 0) return `${bodyMin} to ${grouped.format(bodyMax)} characters`;
  if (written < bodyMin) return `${characters(bodyMin - written)} more needed`;
  const left = bodyMax - text.length;
  return left < 0 ? `${characters(-left)} over the limit` : `${characters(left)} left`;
}

/**
 * Whether the length status is worth announcing to screen readers after a
 * pause in typing: while the review is still too short, and close to the limit.
 * In between, the count stays visible but silent.
 */
export function shouldAnnounceLength(text: string): boolean {
  const { bodyMin, bodyMax } = READER_REVIEW_LIMITS;
  const written = text.trim().length;
  return (written > 0 && written < bodyMin) || bodyMax - text.length <= 200;
}
