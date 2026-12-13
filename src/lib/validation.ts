import { z } from 'zod';
import { CONTACT_LIMITS, CONTACT_TOPIC_KEYS } from './contact';
import { MAX_TAG_LENGTH, parseTagList } from './content';

/**
 * Zod schemas for every write boundary (Server Actions and the JSON API).
 * Shared so the API and the forms cannot drift apart.
 */

const httpsUrl = z
  .string()
  .trim()
  .url('Must be a valid URL.')
  .refine((value) => value.startsWith('https://'), 'Must be an https:// URL.');

/** Checkbox values arrive as "on"; the old autosave sent "true"/"false" and "on"/"off". */
const checkbox = z
  .union([z.string(), z.boolean(), z.null(), z.undefined()])
  .transform((value) => value === true || value === 'on' || value === 'true');

export const postInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200, 'Title must be 200 characters or fewer.'),
  content: z.string().trim().min(1, 'Content is required.').max(500_000, 'Content is too long.'),
  imageUrl: z.union([z.literal(''), z.null(), z.undefined(), httpsUrl]).transform((value) => (value ? value : null)),
  tags: z
    .union([z.string().max(1_000), z.array(z.string()), z.null(), z.undefined()])
    .transform((value) => parseTagList(Array.isArray(value) ? value.join(',') : value)),
  metaDescription: z
    .union([z.string().trim().max(300, 'Meta description must be 300 characters or fewer.'), z.null(), z.undefined()])
    .transform((value) => (value ? value : null)),
  published: checkbox,
});

export type PostInput = z.output<typeof postInputSchema>;

export const postIdSchema = z.string().uuid('Invalid post id.');

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, 'Tag name is required.')
  .max(MAX_TAG_LENGTH, `Tag names are limited to ${MAX_TAG_LENGTH} characters.`)
  .transform((value) => value.replace(/\s+/g, ' '));

export const affiliateInputSchema = z.object({
  productName: z.string().trim().min(1, 'Product name is required.').max(200),
  affiliateLink: httpsUrl,
});

export const articleInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  productSpecs: z.string().trim().min(1, 'Product specifications are required.').max(10_000),
});

/**
 * Public contact form. Messages say how to fix the problem, because they are
 * shown next to the field to someone who is not a developer.
 */
export const contactInputSchema = z.object({
  name: z
    .string({ invalid_type_error: 'Enter your name.' })
    .trim()
    .min(1, 'Enter your name.')
    .max(CONTACT_LIMITS.name, `Use ${CONTACT_LIMITS.name} characters or fewer.`),
  email: z
    .string({ invalid_type_error: 'Enter your email address.' })
    .trim()
    .min(1, 'Enter your email address.')
    .max(CONTACT_LIMITS.email, 'That email address is too long.')
    .email('Enter an email address like name@example.com.'),
  topic: z.enum(CONTACT_TOPIC_KEYS, { errorMap: () => ({ message: 'Choose what your message is about.' }) }),
  message: z
    .string({ invalid_type_error: 'Write your message.' })
    .trim()
    .min(CONTACT_LIMITS.messageMin, `Write at least ${CONTACT_LIMITS.messageMin} characters so we can help.`)
    .max(CONTACT_LIMITS.messageMax, 'Keep your message under 5,000 characters.'),
});

export type ContactInput = z.output<typeof contactInputSchema>;

/** Reads the post fields from a submitted form. */
export function postInputFromFormData(formData: FormData): Record<string, FormDataEntryValue | null> {
  return {
    title: formData.get('title'),
    content: formData.get('content'),
    imageUrl: formData.get('imageUrl'),
    tags: formData.get('tags'),
    metaDescription: formData.get('metaDescription'),
    published: formData.get('published'),
  };
}

/** First error message per field, for showing next to inputs or in a toast. */
export function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    out[key] ??= issue.message;
  }
  return out;
}
