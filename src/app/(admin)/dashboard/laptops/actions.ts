'use server';

import { z } from 'zod';
import type { AiFillResult, DeletePhoneResult, SavePhoneResult } from '@/app/(admin)/dashboard/phones/actions';
import { AI_KEY_REJECTED_MESSAGE, isAiKeyRejected } from '@/lib/ai-errors';
import { getAdminSession } from '@/lib/auth';
import { AiNotConfiguredError, isAiConfigured } from '@/lib/gemini';
import {
  affectedSlugs,
  buildLaptopWriteData,
  isMissingTableError,
  isRecordMissingError,
  isSlugTakenError,
  type ExistingLaptopState,
} from '@/lib/laptops/admin';
import { AiResponseError, extractLaptopFacts, nameMismatch } from '@/lib/laptops/ai';
import { laptopName, laptopSlug } from '@/lib/laptops/format';
import { laptopIdSchema, laptopInputSchema, laptopSlugSchema } from '@/lib/laptops/schema';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { aiRateLimiter } from '@/lib/rate-limit';
import { revalidateLaptopAdminViews, revalidateLaptopContent } from '@/lib/revalidate';
import { firstErrors } from '@/lib/validation';
import { countLaptopFill, laptopFactsToDraftFill, type FieldErrors, type LaptopDraftFill } from './form-model';

/**
 * Server Actions for the laptop manager (ADR-021), modelled line for line on
 * the phone manager's (ADR-016). Server Actions are public HTTP endpoints:
 * each one checks the admin session first, validates its input with zod and
 * returns a typed result instead of throwing.
 */

export type SaveLaptopResult = SavePhoneResult;
export type DeleteLaptopResult = DeletePhoneResult;
export type LaptopAiFillResult = AiFillResult<LaptopDraftFill>;

const NOT_AUTHORISED = 'Not authorised. Please sign in again.';
const TABLE_MISSING =
  'The device tables do not exist on this database yet. Run `npx prisma db push` once, then try again.';
const LAPTOP_GONE = 'This laptop no longer exists. It may have been deleted in another tab.';
const CHANGED_ELSEWHERE =
  'This laptop was changed in another tab or by another admin, so nothing was saved. Reload the page to get the latest version.';
const SLUG_TAKEN = 'That URL is already used by another phone or laptop.';
const AI_NOT_CONFIGURED =
  'AI fill is not set up on this server. Add GEMINI_API_KEY to the environment and restart; until then, type the specs by hand.';

function needsAttention(fieldErrors: FieldErrors): SaveLaptopResult {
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

function changedElsewhere(laptopId: string, userId: string): SaveLaptopResult {
  logger.warn('laptop.save_conflict', { laptopId, userId });
  return { ok: false, message: CHANGED_ELSEWHERE };
}

/** After an update matched no row: whether the laptop is still there (changed meanwhile) or was deleted. */
async function laptopStillExists(id: string): Promise<boolean> {
  try {
    return (await prisma.phone.findUnique({ where: { id }, select: { id: true } })) !== null;
  } catch {
    return true;
  }
}

/**
 * Creates (`id` null) or updates a laptop from the form's payload. The slug
 * defaults to brand + model; a published laptop that moves keeps its old slug
 * for a 308 redirect; publishedAt is set on the first publish and then kept.
 * An update must send the `updatedAt` the form last loaded or saved, or it is
 * refused (see savePhoneAction).
 */
export async function saveLaptopAction(
  id: string | null,
  input: unknown,
  expectedUpdatedAt: string | null = null,
): Promise<SaveLaptopResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: NOT_AUTHORISED };

  let laptopId: string | null = null;
  if (id !== null) {
    const parsedId = laptopIdSchema.safeParse(id);
    if (!parsedId.success) return { ok: false, message: LAPTOP_GONE };
    laptopId = parsedId.data;
  }

  const parsed = laptopInputSchema.safeParse(input);
  if (!parsed.success) return needsAttention(firstErrors(parsed.error));
  const data = parsed.data;

  let slug = data.slug;
  if (!slug) {
    const derived = laptopSlugSchema.safeParse(laptopSlug(data.brand, data.model));
    // slugify() falls back to "post" for names with no Latin letters or digits.
    const fallback = derived.success && derived.data === 'post' && !/post/i.test(laptopName(data.brand, data.model));
    if (!derived.success || fallback) {
      return needsAttention({
        slug: derived.success
          ? 'Type a URL slug: the name has no letters or numbers a web address can use.'
          : (firstErrors(derived.error).form ?? 'Type a URL slug.'),
      });
    }
    slug = derived.data;
  }

  let existing: (ExistingLaptopState & { updatedAt: Date }) | null = null;
  let saved: { id: string; slug: string; published: boolean; previousSlugs: string[]; updatedAt: Date };
  try {
    const now = new Date();
    const select = { id: true, slug: true, published: true, previousSlugs: true, updatedAt: true } as const;
    if (laptopId) {
      existing = await prisma.phone.findUnique({
        where: { id: laptopId, kind: 'LAPTOP' },
        select: { slug: true, published: true, publishedAt: true, previousSlugs: true, updatedAt: true },
      });
      if (!existing) return { ok: false, message: LAPTOP_GONE };
      if (existing.updatedAt.toISOString() !== expectedUpdatedAt) return changedElsewhere(laptopId, session.userId);
      saved = await prisma.phone.update({
        where: { id: laptopId, updatedAt: existing.updatedAt },
        data: buildLaptopWriteData(data, { slug, existing, now }),
        select,
      });
    } else {
      saved = await prisma.phone.create({ data: buildLaptopWriteData(data, { slug, existing: null, now }), select });
    }
  } catch (error) {
    if (isSlugTakenError(error)) return needsAttention({ slug: SLUG_TAKEN });
    if (isRecordMissingError(error)) {
      if (laptopId && (await laptopStillExists(laptopId))) return changedElsewhere(laptopId, session.userId);
      return { ok: false, message: LAPTOP_GONE };
    }
    if (isMissingTableError(error)) return { ok: false, message: TABLE_MISSING };
    logger.error('laptop.save_failed', { error, laptopId, userId: session.userId });
    return { ok: false, message: 'The laptop could not be saved. Try again in a moment.' };
  }

  const wasPublic = existing?.published ?? false;
  const movedUrl = existing !== null && existing.slug !== saved.slug;
  if (wasPublic || saved.published) {
    revalidateLaptopContent(affectedSlugs([existing?.slug, saved.slug], saved.previousSlugs));
  }
  revalidateLaptopAdminViews();
  logger.info(laptopId ? 'laptop.updated' : 'laptop.created', {
    laptopId: saved.id,
    slug: saved.slug,
    published: saved.published,
    userId: session.userId,
  });

  return {
    ok: true,
    id: saved.id,
    slug: saved.slug,
    published: saved.published,
    updatedAt: saved.updatedAt.toISOString(),
    message: saveMessage(laptopId === null, wasPublic, saved.published, movedUrl && wasPublic),
  };
}

/** Deletes a laptop and, through the foreign key's cascade, its reader reviews. */
export async function deleteLaptopAction(id: string): Promise<DeleteLaptopResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: NOT_AUTHORISED };
  const parsedId = laptopIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: LAPTOP_GONE };

  try {
    const deleted = await prisma.phone.delete({
      where: { id: parsedId.data, kind: 'LAPTOP' },
      select: { slug: true, brand: true, model: true, published: true, previousSlugs: true },
    });
    if (deleted.published || deleted.previousSlugs.length > 0) {
      revalidateLaptopContent(affectedSlugs([deleted.slug], deleted.previousSlugs));
    }
    revalidateLaptopAdminViews();
    logger.info('laptop.deleted', { laptopId: parsedId.data, slug: deleted.slug, userId: session.userId });
    return { ok: true, message: `${laptopName(deleted.brand, deleted.model)} was deleted.` };
  } catch (error) {
    if (isRecordMissingError(error)) {
      revalidateLaptopAdminViews();
      return { ok: true, message: 'That laptop was already deleted.' };
    }
    if (isMissingTableError(error)) return { ok: false, message: TABLE_MISSING };
    logger.error('laptop.delete_failed', { error, laptopId: parsedId.data, userId: session.userId });
    return { ok: false, message: 'The laptop could not be deleted. Try again in a moment.' };
  }
}

const aiFillInputSchema = z.object({
  sourceText: z
    .string({ invalid_type_error: 'Paste the spec sheet first.' })
    .trim()
    .min(20, 'Paste the spec sheet first: a few lines of specifications at least.')
    .max(
      LAPTOP_LIMITS.aiSourceText,
      `Paste at most ${LAPTOP_LIMITS.aiSourceText.toLocaleString('en-US')} characters: the specification part is enough.`,
    ),
  brand: z.string().trim().max(LAPTOP_LIMITS.brand).catch(''),
  model: z.string().trim().max(LAPTOP_LIMITS.model).catch(''),
});

/**
 * Reads a pasted spec sheet with Gemini and returns form values for the
 * admin to check. Nothing is saved here: the form merges the values and the
 * admin saves when satisfied.
 */
export async function fillLaptopWithAiAction(
  sourceText: string,
  hint: { brand: string; model: string },
): Promise<LaptopAiFillResult> {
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
    const facts = await extractLaptopFacts(parsed.data.sourceText, { brand, model });
    const fill = laptopFactsToDraftFill(facts);
    const found = countLaptopFill(fill);
    logger.info('laptop.ai_fill', { userId: session.userId, found, characters: parsed.data.sourceText.length });
    if (found === 0) {
      return {
        ok: false,
        message: 'No specifications were found in that text. Paste the spec sheet itself rather than a link.',
      };
    }
    const warning = nameMismatch({ brand, model }, facts)
      ? `The text seems to describe the ${laptopName(facts.brand ?? brand, facts.model ?? '')}, but this form is for the ${laptopName(brand, model)}. Check that you pasted the right spec sheet.`
      : undefined;
    return warning ? { ok: true, fill, found, warning } : { ok: true, fill, found };
  } catch (error) {
    if (error instanceof AiNotConfiguredError) return { ok: false, message: AI_NOT_CONFIGURED };
    if (error instanceof AiResponseError) {
      return { ok: false, message: `${error.message} Try again, or paste a shorter part of the spec sheet.` };
    }
    if (isAiKeyRejected(error)) {
      logger.error('ai.key_rejected', { task: 'laptop-fill', error, userId: session.userId });
      return { ok: false, message: AI_KEY_REJECTED_MESSAGE };
    }
    logger.error('ai.request_failed', { task: 'laptop-fill', error, userId: session.userId });
    return { ok: false, message: 'The AI service did not answer. Try again in a minute.' };
  }
}
