import { Fragment } from 'react';
import PublicFooter from '@/components/PublicFooter';
import PublicHeader from '@/components/PublicHeader';

export default function PublicLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div data-site="public" className="flex min-h-screen flex-col bg-paper text-graphite">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-graphite focus:px-5 focus:py-3 focus:font-semibold focus:text-paper"
      >
        Skip to content
      </a>
      <PublicHeader />
      {/* tabIndex lets the skip link move keyboard focus here. */}
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/*
          The keyed Fragment is a hydration fix (ADR-015). When the page's data is
          still waiting on a JS chunk as hydration reaches this point, React pauses
          and later replays the element that holds {children}. Replaying <main>
          resumes from the wrong DOM position: error #418, and the whole page is
          re-rendered on the client. Replaying a Fragment is safe. The key stops
          React flattening it away. Not <Suspense>: that would stream the shell
          early and turn 404s into soft 200s.
        */}
        <Fragment key="page">{children}</Fragment>
      </main>
      <PublicFooter />
    </div>
  );
}
