import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** Only the columns the admin table shows; post bodies are never loaded for lists. */
export interface PostListItem {
  id: string;
  title: string;
  published: boolean;
  createdAt: Date;
  tags: { id: string; name: string }[];
}

const dateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

export default function PostList({ posts }: { posts: PostListItem[] }): React.JSX.Element {
  return (
    <div className="overflow-x-auto border-2 border-foreground bg-white">
      <Table>
        <TableHeader className="bg-amber-100">
          <TableRow className="border-b-2 border-foreground">
            <TableHead className="font-serif tracking-wider text-foreground">Title</TableHead>
            <TableHead className="font-serif tracking-wider text-foreground">Tags</TableHead>
            <TableHead className="font-serif tracking-wider text-foreground">Status</TableHead>
            <TableHead className="font-serif tracking-wider text-foreground">Created At</TableHead>
            <TableHead className="text-right font-serif tracking-wider text-foreground">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {posts.length > 0 ? (
            posts.map((post) => (
              <TableRow key={post.id} className="border-b-2 border-foreground last:border-b-0">
                <TableCell className="font-mono font-bold">{post.title}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {post.tags.map((tag) => (
                      <Badge
                        key={tag.id}
                        className="rounded-none border-2 border-foreground bg-white px-2 py-0.5 font-mono text-xs text-foreground"
                      >
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    className={`rounded-none border-2 font-mono text-xs ${
                      post.published
                        ? 'border-green-900 bg-green-200 text-green-900'
                        : 'border-amber-900 bg-amber-200 text-amber-900'
                    }`}
                  >
                    {post.published ? 'Published' : 'Draft'}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono">{dateFormat.format(post.createdAt)}</TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="rounded-md border-2 border-foreground bg-amber-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
                  >
                    <Link href={`/posts/edit/${post.id}`} aria-label={`Edit ${post.title}`}>
                      Edit
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={5} className="h-24 text-center font-mono">
                No posts found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
