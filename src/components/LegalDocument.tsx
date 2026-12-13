import PageHeader from '@/components/PageHeader';
import { siteConfig } from '@/lib/site';

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

/**
 * Shared layout for /terms and /privacy. Sections are numbered because legal
 * text is referred to by clause; the contents list links to each one.
 */
export default function LegalDocument({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}): React.JSX.Element {
  return (
    <div className="page-container pb-16">
      <PageHeader title={title} description={intro}>
        <p className="mt-4 text-sm text-steel">
          Last updated{' '}
          <time dateTime={siteConfig.legalUpdated}>{dateFormat.format(new Date(siteConfig.legalUpdated))}</time>
        </p>
      </PageHeader>

      <div className="py-10 md:py-14 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-labelledby="legal-contents" className="mb-10 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          <h2 id="legal-contents" className="text-sm font-semibold text-graphite">
            Contents
          </h2>
          <ol className="mt-3 space-y-1 border-l border-hairline">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="-ml-px flex gap-2 border-l-2 border-transparent py-1 pl-4 text-[0.95rem] text-steel transition-colors hover:border-badge hover:text-graphite"
                >
                  <span className="tabular-nums">{index + 1}.</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="max-w-[68ch] space-y-12">
          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
              <h2
                id={`${section.id}-title`}
                className="font-condensed text-3xl leading-tight font-extrabold tracking-tight text-graphite"
              >
                <span className="text-steel tabular-nums">{index + 1}.</span> {section.title}
              </h2>
              <div className="prose prose-lg mt-4 max-w-none prose-blog">{section.body}</div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
