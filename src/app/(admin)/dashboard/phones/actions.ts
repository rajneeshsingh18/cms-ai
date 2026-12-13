'use server';

import { z } from 'zod';
import { AI_KEY_REJECTED_MESSAGE, isAiKeyRejected } from '@/lib/ai-errors';
import { getAdminSession } from '@/lib/auth';
import { AiNotConfiguredError, isAiConfigured } from '@/lib/gemini';
import { logger } from '@/lib/logger';
import {
  affectedSlugs,
  buildPhoneWriteData,
  isMissingTableError,
  isRecordMissingError,
  isSlugTakenError,
  type ExistingPhoneState,
} from '@/lib/phones/admin';
import { AiResponseError, extractPhoneFacts, nameMismatch } from '@/lib/phones/ai';
import { phoneName, phoneSlug } from '@/lib/phones/format';
import { phoneIdSchema, phoneInputSchema, phoneSlugSchema } from '@/lib/phones/schema';
import { PHONE_LIMITS } from '@/lib/phones/types';
import { prisma } from '@/lib/prisma';
import { aiRateLimiter } from '@/lib/rate-limit';
import { revalidatePhoneAdminViews, revalidatePhoneContent } from '@/lib/revalidate';
import { firstErrors } from '@/lib/validation';
import { countFill, factsToDraftFill, type DraftFill, type FieldErrors } from './form-model';

/**
 * Server Actions for the phone manager (ADR-016). Server Actions are public
 * HTTP endpoints: each one checks the admin session first, validates its
 * input with zod and returns a typed result instead of throwing.
 */

export type SavePhoneResult =
  | { ok: true; id: string; slug: string; published: boolean; updatedAt: string; message: string }
  | { ok: false; message: string; fieldErrors?: FieldErrors };

export type DeletePhoneResult = { ok: boolean; message: string };

export type AiFillResult<Fill = DraftFill> =
  { ok: true; fill: Fill; found: number; warning?: string } | { ok: false; message: string };

const NOT_AUTHORISED = 'Not authorised. Please sign in again.';
const TABLE_MISSING =
  'The phone tables do not exist on this database yet. Run `npx prisma db push` once, then try again.';
const PHONE_GONE = 'This phone no longer exists. It may have been deleted in another tab.';
const CHANGED_ELSEWHERE =
  'This phone was changed in another tab or by another admin, so nothing was saved. Reload the page to get the latest version.';
const SLUG_TAKEN = 'That URL is already used by another phone.';
const AI_NOT_CONFIGURED =
  'AI fill is not set up on this server. Add GEMINI_API_KEY to the environment and restart; until then, type the specs by hand.';

function needsAttention(fieldErrors: FieldErrors): SavePhoneResult {
  const count = Object.keys(fieldErrors).length;
  return {
    ok: false,
    message: count === 1 ? 'One field needs attention.' : `${count} fields need attention.`,
    fieldErrors,
  };
}

function saveMessage(created: boolean, wasPublic: boolean, published: boolean, movedUrl: boolean): string {
  if (published && !wasPublic) return 'Published. The page is live.';
  if (published) return movedUrl ? 'Changes published. The old URL now redirects here.' : 'Changes published.';
  if (wasPublic) return 'Unpublished. Readers can no longer see the page.';
  return created ? 'Draft saved. Only admins can see it.' : 'Draft saved.';
}

function changedElsewhere(phoneId: string, userId: string): SavePhoneResult {
  logger.warn('phone.save_conflict', { phoneId, userId });
  return { ok: false, message: CHANGED_ELSEWHERE };
}

/** After an update matched no row: whether the phone is still there (changed meanwhile) or was deleted. */
async function phoneStillExists(id: string): Promise<boolean> {
  try {
    return (await prisma.phone.findUnique({ where: { id }, select: { id: true } })) !== null;
  } catch {
    // Unknown: "changed elsewhere" is the safer guess, since reloading shows either outcome.
    return true;
  }
}

/**
 * Creates (`id` null) or updates a phone from the form's payload. The slug
 * defaults to brand + model; a published phone that moves keeps its old slug
 * for a 308 redirect; publishedAt is set on the first publish and then kept.
 *
 * An update must send the phone's `updatedAt` as the form last loaded or saved
 * it. Every save writes the whole row, so saving a form that is out of date
 * (another tab, another admin) would silently undo the newer changes: it is
 * refused instead, and nothing is written. A create has no version to send.
 */
export async function savePhoneAction(
  id: string | null,
  input: unknown,
  expectedUpdatedAt: string | null = null,
): Promise<SavePhoneResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: NOT_AUTHORISED };

  let phoneId: string | null = null;
  if (id !== null) {
    const parsedId = phoneIdSchema.safeParse(id);
    if (!parsedId.success) return { ok: false, message: PHONE_GONE };
    phoneId = parsedId.data;
  }

  const parsed = phoneInputSchema.safeParse(input);
  if (!parsed.success) return needsAttention(firstErrors(parsed.error));
  const data = parsed.data;

  let slug = data.slug;
  if (!slug) {
    const derived = phoneSlugSchema.safeParse(phoneSlug(data.brand, data.model));
    // slugify() falls back to "post" for names with no Latin letters or digits.
    const fallback = derived.success && derived.data === 'post' && !/post/i.test(phoneName(data.brand, data.model));
    if (!derived.success || fallback) {
      return needsAttention({
        slug: derived.success
          ? 'Type a URL slug: the name has no letters or numbers a web address can use.'
          : (firstErrors(derived.error).form ?? 'Type a URL slug.'),
      });
    }
    slug = derived.data;
  }

  let existing: (ExistingPhoneState & { updatedAt: Date }) | null = null;
  let saved: { id: string; slug: string; published: boolean; previousSlugs: string[]; updatedAt: Date };
  try {
    const now = new Date();
    const select = { id: true, slug: true, published: true, previousSlugs: true, updatedAt: true } as const;
    if (phoneId) {
      existing = await prisma.phone.findUnique({
        // A laptop's id is "gone" to the phone manager: each kind's actions touch only their own rows (ADR-021).
        where: { id: phoneId, kind: 'PHONE' },
        select: { slug: true, published: true, publishedAt: true, previousSlugs: true, updatedAt: true },
      });
      if (!existing) return { ok: false, message: PHONE_GONE };
      // toISOString() is how the form got the value, so equal versions compare equal as strings.
      if (existing.updatedAt.toISOString() !== expectedUpdatedAt) return changedElsewhere(phoneId, session.userId);
      // The version in the filter makes the write conditional too: a save that lands after the check
      // above matches no row (P2025) instead of being overwritten.
      saved = await prisma.phone.update({
        where: { id: phoneId, updatedAt: existing.updatedAt },
        data: buildPhoneWriteData(data, { slug, existing, now }),
        select,
      });
    } else {
      saved = await prisma.phone.create({ data: buildPhoneWriteData(data, { slug, existing: null, now }), select });
    }
  } catch (error) {
    if (isSlugTakenError(error)) return needsAttention({ slug: SLUG_TAKEN });
    if (isRecordMissingError(error)) {
      if (phoneId && (await phoneStillExists(phoneId))) return changedElsewhere(phoneId, session.userId);
      return { ok: false, message: PHONE_GONE };
    }
    if (isMissingTableError(error)) return { ok: false, message: TABLE_MISSING };
    logger.error('phone.save_failed', { error, phoneId, userId: session.userId });
    return { ok: false, message: 'The phone could not be saved. Try again in a moment.' };
  }

  const wasPublic = existing?.published ?? false;
  const movedUrl = existing !== null && existing.slug !== saved.slug;
  if (wasPublic || saved.published) {
    // Old and new URL, plus every slug that redirects here: a move changes their 308 target, and
    // publishing or unpublishing turns their cached 404s into redirects or back.
    revalidatePhoneContent(affectedSlugs([existing?.slug, saved.slug], saved.previousSlugs));
  }
  revalidatePhoneAdminViews();
  logger.info(phoneId ? 'phone.updated' : 'phone.created', {
    phoneId: saved.id,
    slug: saved.slug,
    published: saved.published,
    userId: session.userId,
  });

  return {
    ok: true,
    id: saved.id,
    slug: saved.slug,
    published: saved.published,
    // The form sends this back with its next save.
    updatedAt: saved.updatedAt.toISOString(),
    message: saveMessage(phoneId === null, wasPublic, saved.published, movedUrl && wasPublic),
  };
}

/** Deletes a phone and, through the foreign key's cascade, its reader reviews. */
export async function deletePhoneAction(id: string): Promise<DeletePhoneResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: NOT_AUTHORISED };
  const parsedId = phoneIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: PHONE_GONE };

  try {
    const deleted = await prisma.phone.delete({
      where: { id: parsedId.data, kind: 'PHONE' },
      select: { slug: true, brand: true, model: true, published: true, previousSlugs: true },
    });
    if (deleted.published || deleted.previousSlugs.length > 0) {
      revalidatePhoneContent(affectedSlugs([deleted.slug], deleted.previousSlugs));
    }
    revalidatePhoneAdminViews();
    logger.info('phone.deleted', { phoneId: parsedId.data, slug: deleted.slug, userId: session.userId });
    return { ok: true, message: `${phoneName(deleted.brand, deleted.model)} was deleted.` };
  } catch (error) {
    if (isRecordMissingError(error)) {
      revalidatePhoneAdminViews();
      return { ok: true, message: 'That phone was already deleted.' };
    }
    if (isMissingTableError(error)) return { ok: false, message: TABLE_MISSING };
    logger.error('phone.delete_failed', { error, phoneId: parsedId.data, userId: session.userId });
    return { ok: false, message: 'The phone could not be deleted. Try again in a moment.' };
  }
}

const aiFillInputSchema = z.object({
  sourceText: z
    .string({ invalid_type_error: 'Paste the spec sheet first.' })
    .trim()
    .min(20, 'Paste the spec sheet first: a few lines of specifications at least.')
    .max(
      PHONE_LIMITS.aiSourceText,
      `Paste at most ${PHONE_LIMITS.aiSourceText.toLocaleString('en-US')} characters: the specification part is enough.`,
    ),
  brand: z.string().trim().max(PHONE_LIMITS.brand).catch(''),
  model: z.string().trim().max(PHONE_LIMITS.model).catch(''),
});

/**
 * Reads a pasted spec sheet with Gemini and returns form values for the
 * admin to check. Nothing is saved here: the form merges the values and the
 * admin saves when satisfied.
 */
export async function fillPhoneWithAiAction(
  sourceText: string,
  hint: { brand: string; model: string },
): Promise<AiFillResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: NOT_AUTHORISED };

  const parsed = aiFillInputSchema.safeParse({ sourceText, brand: hint?.brand, model: hint?.model });
  if (!parsed.success) {
    return { ok: false, message: Object.values(firstErrors(parsed.error))[0] ?? 'Paste the spec sheet first.' };
  }
  if (!isAiConfigured()) return { ok: false, message: AI_NOT_CONFIGURED };

  const key = `ai:${session.userId}`;
  const limit = aiRateLimiter(key);
  if (!limit.success) {
    logger.warn('rate_limited', { key, retryAfterMs: limit.retryAfterMs });
    return { ok: false, message: `Too many requests. Try again in ${Math.ceil(limit.retryAfterMs / 1000)}s.` };
  }

  const { brand, model } = parsed.data;
  try {
    const facts = await extractPhoneFacts(parsed.data.sourceText, { brand, model });
    const fill = factsToDraftFill(facts);
    const found = countFill(fill);
    logger.info('phone.ai_fill', { userId: session.userId, found, characters: parsed.data.sourceText.length });
    if (found === 0) {
      return {
        ok: false,
        message: 'No specifications were found in that text. Paste the spec sheet itself rather than a link.',
      };
    }
    const warning = nameMismatch({ brand, model }, facts)
      ? `The text seems to describe the ${phoneName(facts.brand ?? brand, facts.model ?? '')}, but this form is for the ${phoneName(brand, model)}. Check that you pasted the right spec sheet.`
      : undefined;
    return warning ? { ok: true, fill, found, warning } : { ok: true, fill, found };
  } catch (error) {
    if (error instanceof AiNotConfiguredError) return { ok: false, message: AI_NOT_CONFIGURED };
    if (error instanceof AiResponseError) {
      return { ok: false, message: `${error.message} Try again, or paste a shorter part of the spec sheet.` };
    }
    if (isAiKeyRejected(error)) {
      logger.error('ai.key_rejected', { task: 'phone-fill', error, userId: session.userId });
      return { ok: false, message: AI_KEY_REJECTED_MESSAGE };
    }
    logger.error('ai.request_failed', { task: 'phone-fill', error, userId: session.userId });
    return { ok: false, message: 'The AI service did not answer. Try again in a minute.' };
  }
}
