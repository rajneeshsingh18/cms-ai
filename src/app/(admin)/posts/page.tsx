import type { Metadata } from 'next';
import Link from 'next/link';
import PaginationControls from '@/components/PaginationControls';
import PostList from '@/components/PostList';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { requireAdminPage } from '@/lib/auth';
import { parsePageNumber } from '@/lib/content';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = { title: 'Posts' };

const POSTS_PER_PAGE = 10;

interface PostsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function PostsPage({ searchParams }: PostsPageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const page = parsePageNumber((await searchParams).page) ?? 1;

  // Admin list: everything (drafts included), but never the post bodies.
  const [posts, totalPosts, tags] = await Promise.all([
    prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * POSTS_PER_PAGE,
      take: POSTS_PER_PAGE,
      select: { id: true, title: true, published: true, createdAt: true, tags: { select: { id: true, name: true } } },
    }),
    prisma.post.count(),
    prisma.tag.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Posts</h1>
        <Button
          asChild
          className="rounded-md border-2 border-foreground bg-foreground text-amber-50 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
        >
          <Link href="/posts/new">Create Post</Link>
        </Button>
      </div>

      {/* These links pointed at /dashboard/posts/..., which does not exist (404). */}
      <div className="mb-6 flex flex-wrap gap-2 border-b-2 border-foreground pb-6">
        <Link href="/posts">
          <Badge className="rounded-none border-2 border-foreground bg-amber-200 px-3 py-1 font-mono text-xs text-foreground hover:bg-amber-300">
            All Posts
          </Badge>
        </Link>
        {tags.map((tag) => (
          <Link href={`/posts/filter/${encodeURIComponent(tag.name)}`} key={tag.id}>
            <Badge className="rounded-none border-2 border-foreground bg-white px-3 py-1 font-mono text-xs text-foreground hover:bg-amber-100">
              {tag.name}
            </Badge>
          </Link>
        ))}
      </div>

      <div className="flex-grow">
        <PostList posts={posts} />
      </div>

      <div className="mt-8">
        <PaginationControls
          currentPage={page}
          totalPages={totalPages}
          hrefFor={(n) => (n === 1 ? '/posts' : `/posts?page=${n}`)}
        />
      </div>
    </div>
  );
}
