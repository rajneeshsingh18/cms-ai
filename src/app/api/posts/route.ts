import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { uniqueSlug } from '@/lib/content';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { apiRateLimiter } from '@/lib/rate-limit';
import { revalidateAdminViews, revalidatePublicContent } from '@/lib/revalidate';
import { sanitizePostHtml } from '@/lib/sanitize';
import { firstErrors, postIdSchema, postInputSchema } from '@/lib/validation';

/**
 * Admin JSON API (documented in docs/openapi.yaml).
 *
 *   GET  /api/posts?limit=20&cursor=<id>  list posts (drafts included), newest first
 *   POST /api/posts                        create a post
 *
 * Both require an admin Clerk session. Responses are never cached.
 */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export async function GET(request: Request): Promise<NextResponse> {
  const session = await getAdminSession();
  if (!session) return json({ error: 'Unauthorized' }, 401);

  const params = new URL(request.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(params.get('limit')) || 20));
  const cursor = params.get('cursor');
  if (cursor !== null && !postIdSchema.safeParse(cursor).success) return json({ error: 'Invalid cursor' }, 400);

  try {
    const posts = await prisma.post.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        title: true,
        slug: true,
        published: true,
        imageUrl: true,
        metaDescription: true,
        createdAt: true,
        updatedAt: true,
        tags: { select: { name: true } },
      },
    });
    const hasMore = posts.length > limit;
    const page = hasMore ? posts.slice(0, limit) : posts;
    return json({
      data: page.map((post) => ({ ...post, tags: post.tags.map((tag) => tag.name) })),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    });
  } catch (error) {
    logger.error('api.posts.list_failed', { error });
    return json({ error: 'Failed to fetch posts' }, 500);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getAdminSession();
  if (!session) return json({ error: 'Unauthorized' }, 401);

  const limit = apiRateLimiter(`api:${session.userId}`);
  if (!limit.success)
    return json({ error: 'Too many requests' }, 429, { 'Retry-After': String(Math.ceil(limit.retryAfterMs / 1000)) });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Body must be valid JSON' }, 400);
  }

  const parsed = postInputSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Validation failed', fields: firstErrors(parsed.error) }, 422);
  const { tags, ...fields } = parsed.data;

  try {
    const post = await prisma.post.create({
      data: {
        ...fields,
        content: sanitizePostHtml(fields.content),
        slug: uniqueSlug(fields.title),
        tags: { connectOrCreate: tags.map((name) => ({ where: { name }, create: { name } })) },
      },
      select: { id: true, slug: true, title: true, published: true, createdAt: true },
    });
    revalidateAdminViews();
    if (post.published) revalidatePublicContent([post.slug]);
    logger.info('api.posts.created', { slug: post.slug, userId: session.userId });
    return json({ data: post }, 201, { Location: `/blog/${post.slug}` });
  } catch (error) {
    logger.error('api.posts.create_failed', { error, userId: session.userId });
    return json({ error: 'Failed to create post' }, 500);
  }
}
