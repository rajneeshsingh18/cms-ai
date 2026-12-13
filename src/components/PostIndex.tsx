import PageHeader from '@/components/PageHeader';
import PaginationControls from '@/components/PaginationControls';
import PostCard from '@/components/PostCard';
import type { PostPage } from '@/lib/posts';

export const pageHref = (page: number): string => (page <= 1 ? '/' : `/page/${page}`);

/** Paginated archive body (`/page/N`). The home page (`/`) has its own editorial layout. */
export default function PostIndex({ data }: { data: PostPage }): React.JSX.Element {
  return (
    <div className="page-container pb-16">
      <PageHeader title={`All stories, page ${data.page}`} description={`${data.totalPosts} stories, newest first.`} />
      {/* A ruled index: cells share hairlines, like a contact sheet or a drafting grid. */}
      <section
        aria-label={`Stories on page ${data.page}`}
        className="my-10 grid grid-cols-1 border-t border-l border-hairline sm:grid-cols-2 md:my-14 lg:grid-cols-3"
      >
        {data.posts.map((post) => (
          <div key={post.id} className="border-r border-b border-hairline p-4 sm:p-5 lg:p-6">
            <PostCard post={post} />
          </div>
        ))}
      </section>
      <PaginationControls currentPage={data.page} totalPages={data.totalPages} hrefFor={pageHref} />
    </div>
  );
}
