import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { postIdSchema } from '@/lib/validation';
import EditPostForm from './EditPostForm';

export const metadata: Metadata = { title: 'Edit post' };

interface EditPostPageProps {
  // Next.js 15: params is a Promise. The old synchronous type failed `next build`.
  params: Promise<{ id: string }>;
}

export default async function EditPostPage({ params }: EditPostPageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const { id } = await params;
  // Reject non-UUIDs before they reach Postgres (which would throw on the uuid cast).
  if (!postIdSchema.safeParse(id).success) notFound();

  const post = await prisma.post.findUnique({ where: { id }, include: { tags: true } });
  if (!post) notFound();

  return <EditPostForm post={post} />;
}
