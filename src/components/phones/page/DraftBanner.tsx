/**
 * Shown above a phone or laptop page in draft mode (the admin's preview). The
 * exit link is a plain anchor on purpose: it is never prefetched (a prefetch
 * of the exit route would end the preview by itself), and the full page load
 * lets the admin page it redirects to arrive with the admin's own security
 * headers instead of being rendered inside the public page's.
 */
export default function DraftBanner({
  published,
  noun = 'phone',
  exitHref = '/api/phones/preview?exit=1',
}: {
  published: boolean;
  /** "phone" or "laptop", for the wording. */
  noun?: string;
  /** Where "Exit preview" goes; a laptop page adds `&kind=LAPTOP` so the admin lands on the laptop list. */
  exitHref?: string;
}): React.JSX.Element {
  return (
    <div className="bg-graphite text-paper">
      <div className="page-container flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5">
        <p className="flex items-center gap-2.5 font-semibold">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-badge" />
          {published ? `Preview: the latest saved version of a published ${noun}` : 'Draft preview, not public'}
        </p>
        <a
          href={exitHref}
          className="inline-flex h-11 items-center rounded-full border border-paper/40 px-5 text-sm font-semibold transition-colors hover:border-paper hover:bg-paper hover:text-graphite focus-visible:outline-paper"
        >
          Exit preview
        </a>
      </div>
    </div>
  );
}
