'use server';

import { headers } from 'next/headers';
import { clientAddress } from '@/lib/client-address';
import type { ContactField, ContactFormState } from '@/lib/contact';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { contactGlobalRateLimiter, contactRateLimiter } from '@/lib/rate-limit';
import { contactInputSchema, firstErrors } from '@/lib/validation';

const FIELDS: ContactField[] = ['name', 'email', 'topic', 'message'];

/**
 * The public contact form's Server Action (ADR-012).
 *
 * Unlike the admin actions there is no session to check, so the defences are:
 * Zod validation with length caps, a honeypot field, a per-IP and a global
 * rate limit, and storing the text as plain data (it is never rendered as
 * HTML; React escapes it in the admin inbox). Personal data is not logged.
 */
export async function sendContactMessage(_previous: ContactFormState, formData: FormData): Promise<ContactFormState> {
  // Honeypot: people never see this field; simple bots fill every input. Pretend it worked.
  const honeypot = formData.get('website');
  if (typeof honeypot === 'string' && honeypot.trim() !== '') {
    logger.info('contact.honeypot');
    return { status: 'success' };
  }

  const values = Object.fromEntries(
    FIELDS.map((field) => {
      const value = formData.get(field);
      return [field, typeof value === 'string' ? value.slice(0, 6000) : ''];
    }),
  ) as Record<ContactField, string>;

  const parsed = contactInputSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Some fields need attention. Fix them and send again.',
      fieldErrors: firstErrors(parsed.error),
      values,
    };
  }

  const key = clientAddress(await headers());
  if (!contactRateLimiter(key).success || !contactGlobalRateLimiter('global').success) {
    logger.warn('contact.rate_limited');
    return {
      status: 'error',
      message: 'Too many messages in a short time. Wait 10 minutes, then send it again.',
      values,
    };
  }

  try {
    const saved = await prisma.contactMessage.create({ data: parsed.data, select: { id: true } });
    logger.info('contact.received', { id: saved.id, topic: parsed.data.topic });
    return { status: 'success' };
  } catch (error) {
    // P2021 (table missing) means `prisma db push` has not been run on this database yet.
    logger.error('contact.save_failed', { error });
    return {
      status: 'error',
      message: 'Your message could not be sent right now. Try again in a few minutes.',
      values,
    };
  }
}
