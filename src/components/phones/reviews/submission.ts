import { REVIEW_FIELDS, type ReviewField } from './form-state';

/**
 * Pure helpers for the review form's Server Action (./actions.ts), kept out
 * of the 'use server' file so they are unit tested
 * (tests/unit/phones-reviews.test.ts). No Prisma and no Next.js APIs.
 */

/**
 * Longest text kept from any one field. Well past every limit, so zod still
 * says "too long" instead of the text being cut silently, while a bot cannot
 * make the server hold megabytes.
 */
const MAX_FIELD_CHARS = 6_000;

export type ReviewValues = Record<ReviewField, string>;

export interface ReviewSubmission {
  /** The honeypot field was filled in: a bot, not a person. */
  isBot: boolean;
  /** Exactly what was typed (bounded), echoed back so the fields keep their text after an error. */
  values: ReviewValues;
  /** The same fields tidied for validation and storage, plus the hidden phone id. */
  input: ReviewValues & { phoneId: string };
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.slice(0, MAX_FIELD_CHARS) : '';
}

/*
 * C0/C1 control characters except tab and newline (Postgres rejects NUL),
 * and the bidirectional embedding, override and isolate controls, which can
 * make stored text display differently from what a moderator reads. Joiners
 * (ZWJ/ZWNJ) stay: Indian scripts and emoji need them.
 */
const HIDDEN_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

/** One-line text (name, title): hidden controls removed and every run of whitespace, newlines included, made one space. */
export function tidyLine(value: string): string {
  return value.replace(HIDDEN_CONTROLS, '').replace(/\s+/g, ' ');
}

/**
 * Review text: Windows and old Mac line endings become \n (browsers submit
 * textareas with \r\n, which would count twice against the limit), hidden
 * controls are removed, and blank lines are capped at one in a row.
 */
export function tidyParagraphs(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(HIDDEN_CONTROLS, '')
    .replace(/\n[^\S\n]*(?:\n[^\S\n]*){2,}/g, '\n\n');
}

/** Reads the review form: honeypot, raw values for the echo, tidied values for zod. */
export function readReviewSubmission(formData: FormData): ReviewSubmission {
  const values: ReviewValues = {
    rating: field(formData, 'rating'),
    title: field(formData, 'title'),
    body: field(formData, 'body'),
    name: field(formData, 'name'),
  };
  return {
    isBot: field(formData, 'website').trim() !== '',
    values,
    input: {
      phoneId: field(formData, 'phoneId').trim(),
      rating: values.rating.trim(),
      title: tidyLine(values.title),
      body: tidyParagraphs(values.body),
      name: tidyLine(values.name),
    },
  };
}

/** The errors the form shows beside its fields, from firstErrors(); anything else (the hidden phone id) is dropped. */
export function reviewFieldErrors(errors: Readonly<Record<string, string>>): Partial<Record<ReviewField, string>> {
  const out: Partial<Record<ReviewField, string>> = {};
  for (const name of REVIEW_FIELDS) {
    const message = errors[name];
    if (message) out[name] = message;
  }
  return out;
}

/** "Wait a minute" / "Wait 10 minutes", from a limiter's retryAfterMs. */
export function waitText(retryAfterMs: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return minutes === 1 ? 'Wait a minute' : `Wait ${minutes} minutes`;
}
