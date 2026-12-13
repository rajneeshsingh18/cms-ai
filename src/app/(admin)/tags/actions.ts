'use server';

import { getAdminSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { revalidateAdminViews, revalidatePublicContent } from '@/lib/revalidate';
import { tagNameSchema } from '@/lib/validation';

/**
 * Tag management Server Actions. Like the post actions these had no
 * authorisation, and they revalidated `/dashboard/tags`, a path that does not
 * exist, so the tag table and public tag pages went stale after every change.
 */

interface TagActionResult {
  success?: string;
  error?: string;
}

const NOT_AUTHORISED: TagActionResult = { error: 'Not authorised. Please sign in again.' };

/** Tag ids are UUIDs; anything else is rejected before it reaches Postgres. */
function readId(formData: FormData): string | null {
  const id = formData.get('tagId');
  return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

function refresh(): void {
  revalidateAdminViews();
  // Tag names appear on cards, articles, tag pages and the sitemap.
  revalidatePublicContent();
}

export async function createTagAction(formData: FormData): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const name = tagNameSchema.safeParse(formData.get('name'));
  if (!name.success) return { error: name.error.issues[0]?.message ?? 'Invalid tag name.' };

  try {
    const existing = await prisma.tag.findUnique({ where: { name: name.data } });
    if (existing) return { error: `A tag named "${name.data}" already exists.` };
    await prisma.tag.create({ data: { name: name.data } });
  } catch (error) {
    logger.error('tag.create_failed', { error, userId: session.userId });
    return { error: 'Failed to create tag.' };
  }
  refresh();
  return { success: `Tag "${name.data}" created successfully.` };
}

export async function updateTagAction(formData: FormData): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const id = readId(formData);
  const name = tagNameSchema.safeParse(formData.get('name'));
  if (!id || !name.success) return { error: 'Missing or invalid fields.' };

  try {
    const clash = await prisma.tag.findUnique({ where: { name: name.data } });
    if (clash && clash.id !== id) return { error: `A tag named "${name.data}" already exists.` };
    const updated = await prisma.tag.update({ where: { id }, data: { name: name.data } });
    refresh();
    return { success: `Tag renamed to "${updated.name}".` };
  } catch (error) {
    logger.error('tag.update_failed', { error, tagId: id, userId: session.userId });
    return { error: 'Failed to update tag.' };
  }
}

export async function deleteTagAction(formData: FormData): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const id = readId(formData);
  if (!id) return { error: 'Tag ID is required.' };

  try {
    const tag = await prisma.tag.findUnique({ where: { id } });
    if (!tag) return { error: 'Tag not found.' };
    // Implicit many-to-many: Prisma removes the join rows, posts are untouched.
    await prisma.tag.delete({ where: { id } });
    refresh();
    return { success: `Tag "${tag.name}" has been deleted.` };
  } catch (error) {
    logger.error('tag.delete_failed', { error, tagId: id, userId: session.userId });
    return { error: 'Failed to delete tag.' };
  }
}
