import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import PostIndex, { pageHref } from '@/components/PostIndex';
import { parsePageNumber } from '@/lib/content';
import { getPublishedPostsPage } from '@/lib/posts';
import { buildOpenGraph } from '@/lib/seo';

/** Archive pages 2..N. Pre-rendered at build for the first few, the rest on first request, then cached. */
export const revalidate = 3600;
export const dynamicParams = true;

interface ArchivePageProps {
  params: Promise<{ page: string }>;
}

export async function generateStaticParams(): Promise<{ page: string }[]> {
  const { totalPages } = await getPublishedPostsPage(1);
  return Array.from({ length: Math.min(totalPages, 5) - 1 }, (_, index) => ({ page: String(index + 2) }));
}

export async function generateMetadata({ params }: ArchivePageProps): Promise<Metadata> {
  const page = parsePageNumber((await params).page);
  if (!page) return {};
  return {
    title: `All posts — page ${page}`,
    alternates: { canonical: pageHref(page) },
    openGraph: buildOpenGraph({ url: pageHref(page) }),
  };
}

export default async function ArchivePage({ params }: ArchivePageProps): Promise<React.JSX.Element> {
  const page = parsePageNumber((await params).page);
  if (!page) notFound();
  if (page === 1) permanentRedirect('/');
  const data = await getPublishedPostsPage(page);
  if (page > data.totalPages) notFound();
  return <PostIndex data={data} />;
}
