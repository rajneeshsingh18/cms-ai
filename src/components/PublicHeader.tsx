import HoverPrefetchLink from '@/components/HoverPrefetchLink';
import SiteNav from '@/components/SiteNav';
import { siteConfig } from '@/lib/site';

/**
 * Server component; only the navigation (active state, mobile menu) is a
 * small client component.
 *
 * The admin link moved to the footer: readers never need it, and the old
 * header gave it the most prominent button on every page. Middleware still
 * sends signed-out visitors from /dashboard to /sign-in.
 *
 * Nav links prefetch on intent rather than on load: default viewport prefetch
 * fetched every nav target's payload on each page view, competing with the
 * LCP image on mobile.
 */
export default function PublicHeader(): React.JSX.Element {
  return (
    <header className="sticky top-0 z-50 border-b border-hairline bg-paper">
      <div className="mx-auto flex h-16 max-w-[76rem] items-stretch justify-between gap-4 px-4 sm:px-6">
        <HoverPrefetchLink
          href="/"
          translate="no"
          className="flex items-center font-condensed text-[1.65rem] leading-none font-extrabold tracking-tight text-graphite"
        >
          {siteConfig.name}
          {/* The brand mark: a notification badge, as on the favicon. */}
          <span aria-hidden="true" className="ml-1 size-2 -translate-y-2.5 rounded-full bg-badge" />
        </HoverPrefetchLink>
        <div className="flex items-stretch gap-2">
          <SiteNav />
        </div>
      </div>
    </header>
  );
}
