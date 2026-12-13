import Link from 'next/link';
import { siteConfig } from '@/lib/site';

interface FooterLink {
  href: string;
  label: string;
  /** Feeds, sitemaps and the admin area are not pages worth prefetching. */
  prefetch?: false;
  rel?: string;
}

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Read',
    links: [
      { href: '/', label: 'Latest stories' },
      { href: '/phones', label: 'Phones' },
      { href: '/laptops', label: 'Laptops' },
      { href: '/topic', label: 'Topics' },
      { href: '/search', label: 'Search' },
      { href: '/feed.xml', label: 'RSS feed', prefetch: false },
    ],
  },
  {
    title: 'Site',
    links: [
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact' },
      { href: '/dashboard', label: 'Admin sign-in', prefetch: false, rel: 'nofollow' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/terms', label: 'Terms and conditions' },
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/sitemap.xml', label: 'Sitemap', prefetch: false },
    ],
  },
];

/**
 * Static footer. Links use default `next/link` behaviour except the feed,
 * sitemap and admin entries, which are not client-side routes.
 * The year is computed at build/revalidation time (ISR keeps it current).
 */
export default function PublicFooter(): React.JSX.Element {
  return (
    <footer className="border-t border-hairline bg-glass">
      <div className="mx-auto grid max-w-[76rem] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] md:py-16">
        <div className="max-w-xs">
          <p className="font-condensed text-2xl font-extrabold text-graphite">{siteConfig.name}</p>
          <p className="mt-3 text-pretty text-steel">{siteConfig.description}</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-semibold text-graphite">{column.title}</h2>
            <ul className="mt-3 space-y-1">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={link.prefetch}
                    rel={link.rel}
                    className="inline-block py-1.5 text-steel underline-offset-4 transition-colors hover:text-graphite hover:underline hover:decoration-badge"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-hairline">
        <p className="mx-auto max-w-[76rem] px-4 py-5 text-sm text-steel sm:px-6">
          &copy; {new Date().getFullYear()} {siteConfig.name}. Some links may be affiliate links, which can earn us a
          commission at no extra cost to you.
        </p>
      </div>
    </footer>
  );
}
