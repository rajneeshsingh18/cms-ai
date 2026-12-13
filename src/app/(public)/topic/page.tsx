import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import TopicIndex from '@/components/TopicIndex';
import { popularTags } from '@/components/TopicChips';
import { getPublishedSlugs, getTagsWithCounts } from '@/lib/posts';
import { buildOpenGraph } from '@/lib/seo';
import { groupByInitial, topicCount } from '@/lib/topics';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Topics',
  description: 'Every phone, brand and theme covered on the blog, A to Z.',
  alternates: { canonical: '/topic' },
  openGraph: buildOpenGraph({ url: '/topic' }),
};

/**
 * A–Z index of topics, laid out like a phone's contacts list (TopicIndex).
 * The standfirst carries the numbers and the most-covered topics, so the
 * page says what is here before anyone scrolls.
 */
export default async function TopicsPage(): Promise<React.JSX.Element> {
  const [tags, slugs] = await Promise.all([getTagsWithCounts(), getPublishedSlugs()]);
  const groups = groupByInitial(tags);
  const leaders = popularTags(tags, 3);

  return (
    <div className="page-container pb-16">
      <PageHeader
        title="Topics"
        description={
          tags.length > 0 ? (
            <>
              Every phone, brand and theme we have written about: {topicCount(tags.length)} across {slugs.length}{' '}
              {slugs.length === 1 ? 'story' : 'stories'}.
              {leaders.length > 0 ? (
                <>
                  {' '}
                  Most covered:{' '}
                  {leaders.map((tag, index) => (
                    <span key={tag.name}>
                      {index > 0 ? (index === leaders.length - 1 ? ' and ' : ', ') : null}
                      <Link
                        href={`/tags/${encodeURIComponent(tag.name)}`}
                        prefetch={false}
                        className="font-semibold text-graphite underline decoration-badge decoration-2 underline-offset-4"
                      >
                        {tag.name}
                      </Link>{' '}
                      <span className="tabular-nums">({tag.count})</span>
                    </span>
                  ))}
                  .
                </>
              ) : null}
            </>
          ) : (
            'Every phone, brand and theme we have written about.'
          )
        }
      />

      {tags.length > 0 ? (
        <TopicIndex groups={groups} />
      ) : (
        <section className="py-16">
          <h2 className="font-condensed text-3xl font-extrabold">No topics yet</h2>
          <p className="mt-2 max-w-md text-steel">
            Topics appear here once a published story is tagged. Start from the <Link href="/">latest stories</Link>.
          </p>
        </section>
      )}
    </div>
  );
}
