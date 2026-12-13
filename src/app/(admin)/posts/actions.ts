'use server';

import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { redirect } from 'next/navigation';
import { AI_KEY_REJECTED_MESSAGE, isAiKeyRejected } from '@/lib/ai-errors';
import { getAdminSession } from '@/lib/auth';
import { htmlToText, uniqueSlug } from '@/lib/content';
import { getEnv } from '@/lib/env';
import { AiNotConfiguredError, generateHtml, generateText } from '@/lib/gemini';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { aiRateLimiter, uploadRateLimiter } from '@/lib/rate-limit';
import { revalidateAdminViews, revalidatePublicContent } from '@/lib/revalidate';
import { sanitizePostHtml } from '@/lib/sanitize';
import {
  affiliateInputSchema,
  articleInputSchema,
  firstErrors,
  postIdSchema,
  postInputFromFormData,
  postInputSchema,
  type PostInput,
} from '@/lib/validation';

/**
 * All post-related Server Actions.
 *
 * Server Actions compile to public POST endpoints that anyone can call with
 * the action ID, whatever page they appear on. The original actions had no
 * authorisation at all, so anyone could create, edit or delete posts, upload
 * to Cloudinary and spend the Gemini quota. Every action below:
 *   1. checks the admin session (Clerk + ADMIN_USER_IDS),
 *   2. validates input with Zod,
 *   3. sanitises any HTML before it is stored,
 *   4. rate-limits anything that costs money (AI, uploads),
 *   5. returns a typed result instead of throwing raw errors to the client.
 */

export interface PostActionState {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
}

const NOT_AUTHORISED: PostActionState = { ok: false, message: 'Not authorised. Please sign in again.' };
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

function tagWrites(tags: string[]): { where: { name: string }; create: { name: string } }[] {
  return tags.map((name) => ({ where: { name }, create: { name } }));
}

function parsePost(formData: FormData): { data: PostInput } | { error: PostActionState } {
  const parsed = postInputSchema.safeParse(postInputFromFormData(formData));
  if (!parsed.success) {
    const fieldErrors = firstErrors(parsed.error);
    return { error: { ok: false, message: Object.values(fieldErrors)[0] ?? 'Invalid input.', fieldErrors } };
  }
  return { data: { ...parsed.data, content: sanitizePostHtml(parsed.data.content) } };
}

function rateLimited(key: string, limiter: typeof aiRateLimiter): string | null {
  const result = limiter(key);
  if (result.success) return null;
  logger.warn('rate_limited', { key, retryAfterMs: result.retryAfterMs });
  return `Too many requests. Try again in ${Math.ceil(result.retryAfterMs / 1000)}s.`;
}

/* ------------------------------------------------------------------ posts */

export async function createPostAction(_prev: PostActionState | null, formData: FormData): Promise<PostActionState> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;

  const parsed = parsePost(formData);
  if ('error' in parsed) return parsed.error;
  const { tags, ...fields } = parsed.data;

  let slug: string;
  try {
    const created = await prisma.post.create({
      data: { ...fields, slug: uniqueSlug(fields.title), tags: { connectOrCreate: tagWrites(tags) } },
      select: { slug: true },
    });
    slug = created.slug;
  } catch (error) {
    logger.error('post.create_failed', { error, userId: session.userId });
    return { ok: false, message: 'Database error: failed to create post.' };
  }

  logger.info('post.created', { slug, userId: session.userId, published: fields.published });
  revalidateAdminViews();
  if (fields.published) revalidatePublicContent([slug]);
  // redirect() throws by design, so it must stay outside try/catch.
  redirect('/posts');
}

export async function updatePostAction(_prev: PostActionState | null, formData: FormData): Promise<PostActionState> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;

  const id = postIdSchema.safeParse(formData.get('postId'));
  if (!id.success) return { ok: false, message: 'Invalid post id.' };
  const parsed = parsePost(formData);
  if ('error' in parsed) return parsed.error;
  const { tags, ...fields } = parsed.data;

  let slug: string;
  let wasPublished: boolean;
  try {
    const existing = await prisma.post.findUnique({ where: { id: id.data }, select: { slug: true, published: true } });
    if (!existing) return { ok: false, message: 'Post not found.' };
    ({ slug, published: wasPublished } = existing);
    await prisma.post.update({
      where: { id: id.data },
      data: { ...fields, tags: { set: [], connectOrCreate: tagWrites(tags) } },
    });
  } catch (error) {
    logger.error('post.update_failed', { error, postId: id.data, userId: session.userId });
    return { ok: false, message: 'Database error: failed to update post.' };
  }

  revalidateAdminViews();
  // Drafts are invisible to readers, so autosaving a draft leaves public caches alone.
  if (wasPublished || fields.published) revalidatePublicContent([slug]);

  if (formData.get('intent') === 'save-and-close') redirect('/posts');
  return { ok: true, message: 'Post updated successfully.' };
}

export async function deletePostAction(postId: string): Promise<PostActionState> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const id = postIdSchema.safeParse(postId);
  if (!id.success) return { ok: false, message: 'Invalid post id.' };

  try {
    const deleted = await prisma.post.delete({ where: { id: id.data }, select: { slug: true, published: true } });
    logger.info('post.deleted', { slug: deleted.slug, userId: session.userId });
    if (deleted.published) revalidatePublicContent([deleted.slug]);
  } catch (error) {
    logger.error('post.delete_failed', { error, postId: id.data, userId: session.userId });
    return { ok: false, message: 'Failed to delete post.' };
  }
  revalidateAdminViews();
  redirect('/posts');
}

/* ----------------------------------------------------------------- images */

export async function uploadImageAction(formData: FormData): Promise<{ imageUrl?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) return { error: NOT_AUTHORISED.message };
  const limited = rateLimited(`upload:${session.userId}`, uploadRateLimiter);
  if (limited) return { error: limited };

  const file = formData.get('image');
  if (!(file instanceof File) || file.size === 0) return { error: 'No image provided.' };
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) return { error: 'Use a JPEG, PNG, WebP, AVIF or GIF image.' };
  if (file.size > MAX_UPLOAD_BYTES) return { error: 'Images must be 5 MB or smaller.' };

  const env = getEnv();
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return { error: 'Image uploads are not configured on this server.' };
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    // Streaming avoids building a base64 data URI (+33% memory) as the old code did.
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: env.CLOUDINARY_UPLOAD_FOLDER, resource_type: 'image', overwrite: false },
        (error, response) =>
          error || !response ? reject(error ?? new Error('Empty Cloudinary response')) : resolve(response),
      );
      stream.end(buffer);
    });
    logger.info('image.uploaded', { userId: session.userId, bytes: file.size, publicId: result.public_id });
    return { imageUrl: result.secure_url };
  } catch (error) {
    logger.error('image.upload_failed', { error, userId: session.userId });
    return { error: 'Failed to upload image.' };
  }
}

/* --------------------------------------------------------------------- AI */

async function runAi<T>(userId: string, task: string, run: () => Promise<T>): Promise<{ value?: T; error?: string }> {
  const limited = rateLimited(`ai:${userId}`, aiRateLimiter);
  if (limited) return { error: limited };
  try {
    return { value: await run() };
  } catch (error) {
    if (error instanceof AiNotConfiguredError) return { error: error.message };
    if (isAiKeyRejected(error)) {
      logger.error('ai.key_rejected', { task, error, userId });
      return { error: AI_KEY_REJECTED_MESSAGE };
    }
    logger.error('ai.request_failed', { task, error, userId });
    return { error: 'The AI request failed. Please try again.' };
  }
}

/** Post body (HTML) is reduced to plain text before it is sent to the model. */
function promptExcerpt(content: string): string {
  return htmlToText(content).slice(0, 1_500);
}

export async function generateMetaDescriptionAction(
  postContent: string,
): Promise<{ description?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) return { error: NOT_AUTHORISED.message };
  if (!postContent?.trim()) return { error: 'Post content is required to generate a description.' };

  const prompt = `Based on the following blog post content, write a compelling and concise SEO meta description. It must be a single paragraph under 155 characters that encourages users to click. Do not include quotation marks. Post content: "${promptExcerpt(postContent)}"`;
  const { value, error } = await runAi(session.userId, 'meta_description', () => generateText(prompt));
  return error ? { error } : { description: (value ?? '').replace(/["“”]/g, '').slice(0, 300) };
}

export async function suggestTagsAction(postContent: string): Promise<{ tags?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) return { error: NOT_AUTHORISED.message };
  if (!postContent?.trim()) return { error: 'Post content is required to suggest tags.' };

  const prompt = `Based on the following blog post content, suggest 5-7 relevant tags as a single line of comma-separated values, for example: tech, AI, web development. No introductory text and no quotation marks. Post content: "${promptExcerpt(postContent)}"`;
  const { value, error } = await runAi(session.userId, 'suggest_tags', () => generateText(prompt));
  return error ? { error } : { tags: (value ?? '').replace(/<\/?p>|["“”]/g, '').trim() };
}

export async function generateAffiliateContentAction(
  productName: string,
  affiliateLink: string,
): Promise<{ htmlContent?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) return { error: NOT_AUTHORISED.message };
  const input = affiliateInputSchema.safeParse({ productName, affiliateLink });
  if (!input.success) return { error: Object.values(firstErrors(input.error))[0] };

  const { productName: name, affiliateLink: link } = input.data;
  const prompt = `Generate a short, engaging product review section for a blog post about "${name}". Output a single block of HTML only, containing:
1. An <h2> with a catchy title.
2. A short introductory paragraph.
3. An <h3>Pros</h3> followed by a <ul> of 4-6 pros.
4. An <h3>Cons</h3> followed by a <ul> of 2-3 cons.
5. A concluding paragraph.
6. This call-to-action exactly: <a href="${link}" target="_blank" rel="sponsored nofollow noopener" style="display:inline-block; padding:10px 20px; background-color:#007bff; color:white; text-decoration:none; border-radius:5px;">Buy Now</a>
No markdown, no text outside the HTML.`;
  const { value, error } = await runAi(session.userId, 'affiliate', () => generateHtml(prompt));
  return error ? { error } : { htmlContent: value };
}

/** Replaces the old client-side call that exposed the Gemini key in the browser bundle. */
export async function generateArticleAction(
  title: string,
  productSpecs: string,
): Promise<{ html?: string; error?: string }> {
  const session = await getAdminSession();
  if (!session) return { error: NOT_AUTHORISED.message };
  const input = articleInputSchema.safeParse({ title, productSpecs });
  if (!input.success) return { error: Object.values(firstErrors(input.error))[0] };

  const prompt = `Write a 1000-word SEO-optimized article about: ${input.data.title}. Product specifications: ${input.data.productSpecs}. Structure it with an outline, full content in Markdown, a pros/cons table, a conclusion, and 5 FAQs. Use a conversational, human-like tone. Do not wrap the answer in a code block.`;
  const { value, error } = await runAi(session.userId, 'article', () => generateHtml(prompt));
  return error ? { error } : { html: value };
}
