'use server';

import { revalidatePath } from 'next/cache';
import { getAdminSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { postIdSchema } from '@/lib/validation';

/** Admin inbox actions. Same rules as every admin action: session first, validated ids, typed results. */

export interface MessageActionResult {
  success?: string;
  error?: string;
}

const NOT_AUTHORISED: MessageActionResult = { error: 'Not authorised. Please sign in again.' };

function readId(formData: FormData): string | null {
  const parsed = postIdSchema.safeParse(formData.get('messageId'));
  return parsed.success ? parsed.data : null;
}

export async function setMessageReadAction(formData: FormData): Promise<MessageActionResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const id = readId(formData);
  if (!id) return { error: 'Invalid message id.' };
  const read = formData.get('read') === 'true';

  try {
    await prisma.contactMessage.update({ where: { id }, data: { read } });
  } catch (error) {
    logger.error('message.update_failed', { error, messageId: id, userId: session.userId });
    return { error: 'Could not update the message. Refresh the page and try again.' };
  }
  revalidatePath('/messages');
  return { success: read ? 'Marked as read.' : 'Marked as unread.' };
}

export async function deleteMessageAction(formData: FormData): Promise<MessageActionResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const id = readId(formData);
  if (!id) return { error: 'Invalid message id.' };

  try {
    await prisma.contactMessage.delete({ where: { id } });
  } catch (error) {
    logger.error('message.delete_failed', { error, messageId: id, userId: session.userId });
    return { error: 'Could not delete the message. It may already be gone; refresh the page.' };
  }
  logger.info('message.deleted', { messageId: id, userId: session.userId });
  revalidatePath('/messages');
  return { success: 'Message deleted.' };
}
