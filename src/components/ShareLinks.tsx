/**
 * Plain share links: no third-party scripts, widgets or tracking pixels are
 * loaded; each service only sees the visit if the reader clicks.
 * WhatsApp comes first because it is how most phone shoppers share links.
 */
export default function ShareLinks({ title, url }: { title: string; url: string }): React.JSX.Element {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const targets = [
    { label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}` },
    { label: 'X', href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
  ];

  return (
    <section aria-labelledby="share-heading" className="mt-12 border-t border-hairline pt-6">
      <h2 id="share-heading" className="font-semibold text-graphite">
        Share this article
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {targets.map((target) => (
          <li key={target.label}>
            <a
              href={target.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-full border border-control px-4 font-medium text-graphite transition-colors hover:border-graphite hover:bg-graphite hover:text-paper"
            >
              {target.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
        <li>
          <a
            href={`mailto:?subject=${t}&body=${u}`}
            className="inline-flex h-11 items-center rounded-full border border-control px-4 font-medium text-graphite transition-colors hover:border-graphite hover:bg-graphite hover:text-paper"
          >
            Email
          </a>
        </li>
      </ul>
    </section>
  );
}
