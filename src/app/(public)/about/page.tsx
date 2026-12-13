import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { buildOpenGraph } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About',
  description: 'About the author and the purpose of this blog.',
  alternates: { canonical: '/about' },
  openGraph: buildOpenGraph({ url: '/about' }),
};

/**
 * Static page. The copy is the author's own; only the layout changed. The
 * monogram mirrors the favicon (an app icon with a notification badge) until
 * a real photo is added to /public.
 */
export default function AboutPage(): React.JSX.Element {
  return (
    <div className="page-container pb-16">
      <PageHeader title="About this blog" description="A little bit about the author and the purpose of this site." />

      <div className="grid gap-10 py-10 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-16 md:py-14">
        <div aria-hidden="true" className="relative size-32 md:size-48">
          <div className="grid size-full place-items-center rounded-[28%] bg-graphite font-condensed text-6xl font-extrabold text-paper md:text-8xl">
            {siteConfig.monogram}
          </div>
          <span className="absolute -top-1.5 -right-1.5 size-7 rounded-full border-4 border-paper bg-badge md:size-9" />
        </div>

        <div className="max-w-[68ch]">
          <div className="prose prose-lg max-w-none prose-blog">
            <h2>Hello!</h2>
            <p>
              Welcome to my blog! I started this site as a project to explore the power of AI in content creation, using
              tools like Next.js, Prisma, and Google&apos;s Gemini API.
            </p>
            <p>
              Here, I write about technology, web development, and the fascinating intersection of artificial
              intelligence and creativity. My goal is to share what I&apos;m learning and provide helpful insights for
              fellow developers and tech enthusiasts.
            </p>
            <p>
              This entire CMS, from the rich text editor to the AI content generator, was built from the ground up.
              Thanks for stopping by!
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            <Link
              href="/"
              className="group rounded-screen-sm bg-glass p-6 transition-colors hover:bg-graphite hover:text-paper"
            >
              <span className="block font-condensed text-2xl font-extrabold">Read the latest</span>
              <span className="mt-1 block text-steel group-hover:text-paper/80">Reviews, buying advice and news.</span>
            </Link>
            <Link
              href="/contact"
              className="group rounded-screen-sm bg-glass p-6 transition-colors hover:bg-graphite hover:text-paper"
            >
              <span className="block font-condensed text-2xl font-extrabold">Get in touch</span>
              <span className="mt-1 block text-steel group-hover:text-paper/80">
                Questions, corrections or a phone to review.
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
