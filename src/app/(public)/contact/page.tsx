import type { Metadata } from 'next';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { buildOpenGraph } from '@/lib/seo';
import ContactForm from './ContactForm';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Ask a question, suggest a phone to review or report a correction.',
  alternates: { canonical: '/contact' },
  openGraph: buildOpenGraph({ url: '/contact' }),
};

const GUIDANCE = [
  {
    title: 'Suggesting a phone',
    body: 'Name the exact model and storage variant, and the price range you are shopping in. It helps us decide what to compare it against.',
  },
  {
    title: 'Reporting a correction',
    body: 'Link the article and quote the line that is wrong. Specs and prices change after launch, so a source helps.',
  },
  {
    title: 'Partnerships',
    body: 'Tell us who you are, what you have in mind and your timeline.',
  },
];

/**
 * Static page; the form is the only client component and posts to a Server
 * Action, so it also works before JavaScript loads.
 */
export default function ContactPage(): React.JSX.Element {
  return (
    <div className="page-container pb-16">
      <PageHeader
        title="Contact"
        description="Questions about a review, a phone you want covered or something we got wrong? Send a message and we'll reply by email."
      />

      <div className="grid gap-12 py-10 md:py-14 lg:grid-cols-12 lg:gap-16">
        <section aria-label="Contact form" className="rounded-screen bg-glass p-5 sm:p-8 lg:col-span-7">
          <ContactForm />
        </section>

        <aside aria-labelledby="guidance-heading" className="lg:col-span-5">
          <h2 id="guidance-heading" className="font-condensed text-3xl font-extrabold tracking-tight">
            What to include
          </h2>
          <dl className="mt-6 divide-y divide-hairline border-y border-hairline">
            {GUIDANCE.map((item) => (
              <div key={item.title} className="py-5">
                <dt className="font-semibold text-graphite">{item.title}</dt>
                <dd className="mt-1 text-pretty text-steel">{item.body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-steel">
            Want new reviews as they are published? Follow the{' '}
            <Link
              href="/feed.xml"
              prefetch={false}
              className="font-semibold text-graphite underline underline-offset-4"
            >
              RSS feed
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
