import type { Metadata } from 'next';
import PageHeader from '@/components/PageHeader';
import PostCard from '@/components/PostCard';
import SearchForm from '@/components/SearchForm';
import TopicChips, { popularTags } from '@/components/TopicChips';
import { MIN_SEARCH_LENGTH, normaliseSearchQuery } from '@/lib/content';
import { getTagsWithCounts, searchPosts } from '@/lib/posts';

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const query = normaliseSearchQuery((await searchParams).q);
  return {
    title: query ? `Search results for “${query}”` : 'Search',
    // Result pages are thin, duplicate content; keep them out of the index but let crawlers follow links.
    robots: { index: false, follow: true },
    alternates: { canonical: '/search' },
  };
}

/**
 * Dynamic by nature (reads `searchParams`). Works without JavaScript: the
 * form is a plain GET form that `next/form` upgrades to client navigation.
 */
export default async function SearchPage({ searchParams }: SearchPageProps): Promise<React.JSX.Element> {
  const query = normaliseSearchQuery((await searchParams).q);
  const searchable = query.length >= MIN_SEARCH_LENGTH;
  const [results, tags] = await Promise.all([searchable ? searchPosts(query) : [], getTagsWithCounts()]);
  const suggestions = popularTags(tags, 10);

  return (
    <div className="page-container pb-16">
      <PageHeader title="Search" description="Find reviews and news by phone, brand or feature.">
        <SearchForm id="search-page-input" defaultValue={query} className="mt-6 max-w-2xl" />
      </PageHeader>

      <div className="py-10 md:py-14">
        {searchable ? (
          <section aria-labelledby="results-heading" className="max-w-3xl">
            <h2 id="results-heading" className="text-lg font-semibold text-graphite">
              {results.length === 0
                ? `No stories match “${query}”`
                : `${results.length}${results.length === 30 ? '+' : ''} ${results.length === 1 ? 'story matches' : 'stories match'} “${query}”`}
            </h2>
            {results.length > 0 ? (
              <div className="mt-4 divide-y divide-hairline border-t border-hairline">
                {results.map((post) => (
                  <PostCard key={post.id} post={post} variant="compact" headingLevel="h3" />
                ))}
              </div>
            ) : (
              <p className="mt-3 text-steel">
                Check the spelling, or try a brand or model name such as &ldquo;Samsung&rdquo; or &ldquo;battery&rdquo;.
              </p>
            )}
          </section>
        ) : query ? (
          <p className="text-steel">Type at least {MIN_SEARCH_LENGTH} characters to search.</p>
        ) : null}

        {suggestions.length > 0 && (!searchable || results.length === 0) ? (
          <section aria-labelledby="suggestions-heading" className={searchable || query ? 'mt-12' : undefined}>
            <h2 id="suggestions-heading" className="font-condensed text-3xl font-extrabold tracking-tight">
              Or browse a topic
            </h2>
            <TopicChips tags={suggestions} className="mt-5" />
          </section>
        ) : null}
      </div>
    </div>
  );
}
