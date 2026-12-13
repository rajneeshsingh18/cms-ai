import type { Metadata } from 'next';
import Link from 'next/link';
import PostList from '@/components/PostList';
import { Badge } from '@/components/ui/badge';
import { requireAdminPage } from '@/lib/auth';
import { safeDecode } from '@/lib/content';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = { title: 'Posts by tag' };

interface FilteredPostsPageProps {
  params: Promise<{ tagName: string }>;
}

export default async function FilteredPostsPage({ params }: FilteredPostsPageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const tagName = safeDecode((await params).tagName);
  const posts = await prisma.post.findMany({
    where: { tags: { some: { name: tagName } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: { id: true, title: true, published: true, createdAt: true, tags: { select: { id: true, name: true } } },
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Posts Tagged With:</h1>
          <Badge className="mt-2 text-lg">{tagName}</Badge>
        </div>
        <Link href="/posts" className="text-sm hover:underline">
          &larr; Back to all posts
        </Link>
      </div>
      <PostList posts={posts} />
    </div>
  );
}
