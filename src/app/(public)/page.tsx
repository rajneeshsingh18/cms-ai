import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import LaptopCard from '@/components/LaptopCard';
import PaginationControls from '@/components/PaginationControls';
import PhoneCard from '@/components/PhoneCard';
import PhoneTeardown from '@/components/PhoneTeardownLoader';
import PostCard from '@/components/PostCard';
import { pageHref } from '@/components/PostIndex';
import SearchForm from '@/components/SearchForm';
import TopicChips, { popularTags } from '@/components/TopicChips';
import { getLatestLaptops } from '@/lib/laptops/data';
import { getLatestPhones } from '@/lib/phones/data';
import { getPublishedPostsPage, getTagsWithCounts } from '@/lib/posts';
import { buildOpenGraph, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

/**
 * Home page: statically generated, regenerated at most hourly (ISR) and
 * immediately after an admin edit (tag revalidation).
 *
 * Layout (docs/DESIGN_SYSTEM.md): the newest story opens the page as the
 * hero, the next two get images, the rest are compact rows, then the latest
 * phones, the latest laptops (ADR-021), the teardown and topics.
 * Pagination continues at /page/2; the old `/?page=N` URLs redirect there.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name}: smartphone reviews and mobile tech news` },
  alternates: { canonical: '/' },
  openGraph: buildOpenGraph({ url: '/' }),
};

export default async function HomePage(): Promise<React.JSX.Element> {
  const [data, tags, phones, laptops] = await Promise.all([
    getPublishedPostsPage(1),
    getTagsWithCounts(),
    getLatestPhones(4),
    getLatestLaptops(4),
  ]);
  const [lead, ...rest] = data.posts;
  const featured = rest.slice(0, 2);
  const more = rest.slice(2);

  return (
    <div className="page-container pb-16">
      <JsonLd data={[websiteJsonLd(), organizationJsonLd()]} />

      <div className="flex flex-col gap-4 border-b border-hairline py-6 md:flex-row md:items-center md:justify-between md:gap-10">
        <h1 className="text-lg font-semibold text-graphite md:text-xl">Smartphone reviews and mobile tech news</h1>
        <SearchForm id="home-search" className="md:max-w-md" />
      </div>

      {lead ? (
        <>
          <section aria-label="Latest story" className="py-8 md:py-14">
            <PostCard post={lead} variant="lead" priority />
          </section>

          {rest.length > 0 ? (
            <section aria-labelledby="more-heading" className="border-t border-hairline py-10 md:py-14">
              <h2 id="more-heading" className="font-condensed text-4xl font-extrabold tracking-tight">
                More stories
              </h2>
              <div className="mt-8 grid gap-x-10 gap-y-12 lg:grid-cols-12">
                <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:col-span-8">
                  {featured.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      headingLevel="h3"
                      sizes="(min-width: 1216px) 360px, (min-width: 640px) 50vw, 100vw"
                    />
                  ))}
                </div>
                {more.length > 0 ? (
                  <div className="divide-y divide-hairline border-t border-hairline lg:col-span-4 lg:border-t-0 lg:border-l lg:pl-8 [&>article:first-child]:lg:pt-0">
                    {more.map((post) => (
                      <PostCard key={post.id} post={post} variant="compact" headingLevel="h3" />
                    ))}
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="py-20">
          <h2 className="font-condensed text-4xl font-extrabold">No stories yet</h2>
          <p className="mt-3 max-w-md text-lg text-steel">
            The first review is on its way. Follow the <Link href="/feed.xml">RSS feed</Link> to get it as soon as it is
            published.
          </p>
        </section>
      )}

      {/* Phone and laptop cards are not <article>s: the six stories stay the page's only articles. */}
      {phones.length > 0 ? (
        <section aria-labelledby="phones-heading" className="border-t border-hairline py-10 md:py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="phones-heading" className="font-condensed text-4xl font-extrabold tracking-tight">
              Latest phones
            </h2>
            <Link href="/phones" className="font-semibold underline decoration-badge decoration-2 underline-offset-4">
              All phones
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {phones.map((phone) => (
              <PhoneCard
                key={phone.id}
                phone={phone}
                sizes="(min-width: 1216px) 280px, (min-width: 1024px) 24vw, 48vw"
              />
            ))}
          </div>
        </section>
      ) : null}

      {laptops.length > 0 ? (
        <section aria-labelledby="laptops-heading" className="border-t border-hairline py-10 md:py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="laptops-heading" className="font-condensed text-4xl font-extrabold tracking-tight">
              Latest laptops
            </h2>
            <Link href="/laptops" className="font-semibold underline decoration-badge decoration-2 underline-offset-4">
              All laptops
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {laptops.map((laptop) => (
              <LaptopCard
                key={laptop.id}
                laptop={laptop}
                sizes="(min-width: 1216px) 280px, (min-width: 1024px) 24vw, 48vw"
              />
            ))}
          </div>
        </section>
      ) : null}

      <section
        aria-labelledby="teardown-heading"
        className="blueprint -mx-4 my-4 border-y border-hairline bg-glass px-4 py-10 sm:mx-0 sm:rounded-screen sm:border sm:px-8 md:py-14 lg:px-12"
      >
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold text-steel">
            <span aria-hidden="true" className="size-2 rounded-full bg-badge" />
            Interactive teardown
          </p>
          <h2
            id="teardown-heading"
            className="mt-2 font-condensed text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.98] font-extrabold tracking-tight text-balance"
          >
            What’s inside a smartphone
          </h2>
          <p className="mt-3 text-lg text-steel">
            Pick a part to see what it does and what to check before you buy. Drawn from a typical 2026 phone, not one
            model.
          </p>
        </div>
        <div className="mt-8 md:mt-10">
          <PhoneTeardown />
        </div>
      </section>

      {tags.length > 0 ? (
        <section aria-labelledby="topics-heading" className="border-t border-hairline py-10 md:py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="topics-heading" className="font-condensed text-4xl font-extrabold tracking-tight">
              Browse by topic
            </h2>
            <Link href="/topic" className="font-semibold underline decoration-badge decoration-2 underline-offset-4">
              All {tags.length} topics
            </Link>
          </div>
          <TopicChips tags={popularTags(tags, 12)} className="mt-6" />
        </section>
      ) : null}

      <PaginationControls currentPage={1} totalPages={data.totalPages} hrefFor={pageHref} />
    </div>
  );
}
