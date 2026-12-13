/**
 * A reading section of the phone page: the heading (and a short intro) in a
 * left rail that stays in view from `lg`, the content beside it. On phones
 * the rail is simply the section's header.
 */
export default function Section({
  id,
  title,
  intro,
  rail,
  children,
}: {
  id: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  /** Extra content under the heading, e.g. the review's score ring and byline. */
  rail?: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="border-t border-hairline py-10 md:py-14 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-x-16"
    >
      <div className="lg:sticky lg:top-32 lg:self-start">
        <h2
          id={headingId}
          className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight text-balance break-words"
        >
          {title}
        </h2>
        {intro ? <p className="mt-3 max-w-xl text-pretty text-steel">{intro}</p> : null}
        {rail}
      </div>
      <div className="mt-8 min-w-0 lg:mt-1">{children}</div>
    </section>
  );
}
