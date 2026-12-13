import { Check, Minus, Plus, X } from 'lucide-react';
import type { SubScoreEntry } from '@/lib/devices/format';
import type { ReviewableDevice } from '@/lib/devices/types';
import { formatLongDate, formatScore, scoreLabel, subScoreList } from '@/lib/phones/format';
import type { PhoneDetail } from '@/lib/phones/types';
import { siteConfig } from '@/lib/site';
import Section from './Section';
import { demoteHeadings, growStyle, ringOffset, wasUpdated } from './helpers';

/**
 * The editor's review: score ring and byline in the rail; verdict, scores
 * by area, pros and cons, then the full review. Pros and cons stay visible
 * under real "Pros" / "Cons" headings: the Product structured data lists
 * them as positive and negative notes, which must match visible text.
 * Shared by every device kind (ADR-021): a laptop passes its own sub-score
 * entries, since its areas differ (keyboard, not camera).
 */
export default function ReviewSection({
  phone,
  subScores: entries,
}: {
  /** The reviewed device (the prop keeps its phone-era name). */
  phone: ReviewableDevice & Partial<Pick<PhoneDetail, 'subScores'>>;
  /** The kind's filled sub-scores; a phone's are read from its own field when omitted. */
  subScores?: readonly SubScoreEntry[];
}): React.JSX.Element {
  const subScores = entries ?? subScoreList(phone.subScores ?? {});
  const verdict = phone.verdict?.trim();
  const published = phone.publishedAt ?? phone.createdAt;
  const body = phone.reviewHtml.trim();

  return (
    <Section
      id="review"
      title={`Our ${phone.model} review`}
      rail={
        <>
          {phone.score !== null ? <ScoreRing score={phone.score} /> : null}
          <p className="mt-6 text-sm text-steel">
            <span className="block font-semibold text-graphite">By {phone.reviewer?.trim() || siteConfig.name}</span>
            <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
              <span>
                Published <time dateTime={published}>{formatLongDate(published)}</time>
              </span>
              {wasUpdated(published, phone.updatedAt) ? (
                <span>
                  Updated <time dateTime={phone.updatedAt}>{formatLongDate(phone.updatedAt)}</time>
                </span>
              ) : null}
            </span>
          </p>
        </>
      }
    >
      {verdict ? (
        <div className="border-l-[3px] border-badge pl-5">
          <h3 className="text-sm font-semibold text-steel">Verdict</h3>
          <p className="mt-2 max-w-[40ch] font-condensed text-[1.75rem] leading-[1.12] font-bold tracking-tight text-pretty sm:text-[2.125rem]">
            {verdict}
          </p>
        </div>
      ) : null}

      {subScores.length > 0 ? (
        <div className={verdict ? 'mt-12' : undefined}>
          <h3 className="font-condensed text-2xl leading-tight font-bold tracking-tight">Scores by area</h3>
          <dl className="mt-4 max-w-2xl border-t-2 border-graphite">
            {subScores.map((entry) => (
              <div
                key={entry.key}
                className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3rem] items-center gap-x-4 border-b border-hairline py-3"
              >
                <dt className="font-semibold">{entry.label}</dt>
                <dd aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-glass">
                  <span
                    data-grow
                    className="block h-full rounded-full bg-graphite"
                    style={growStyle(entry.value, 10)}
                  />
                </dd>
                <dd className="text-right font-condensed text-2xl leading-none font-bold tracking-tight tabular-nums">
                  {formatScore(entry.value)}
                  <span className="sr-only"> out of 10</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {phone.pros.length > 0 || phone.cons.length > 0 ? (
        <div className={`grid gap-10 sm:grid-cols-2 sm:gap-8 ${verdict || subScores.length > 0 ? 'mt-12' : ''}`}>
          {phone.pros.length > 0 ? <Notes title="Pros" items={phone.pros} kind="pro" /> : null}
          {phone.cons.length > 0 ? <Notes title="Cons" items={phone.cons} kind="con" /> : null}
        </div>
      ) : null}

      {body ? (
        <div
          className={`max-w-[68ch] ${
            verdict || subScores.length > 0 || phone.pros.length > 0 || phone.cons.length > 0 ? 'mt-12' : ''
          }`}
        >
          {/* Sanitised on save (reviewHtml); only heading levels change here. */}
          <div
            className="prose prose-lg max-w-none prose-blog"
            dangerouslySetInnerHTML={{ __html: demoteHeadings(body) }}
          />
        </div>
      ) : null}
    </Section>
  );
}

function ScoreRing({ score }: { score: number }): React.JSX.Element {
  return (
    <div className="mt-6 flex items-center gap-5 lg:block">
      <div className="relative size-36 shrink-0 lg:size-40">
        <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false" className="size-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-hairline" />
          <circle
            data-draw
            cx="60"
            cy="60"
            r="52"
            fill="none"
            strokeWidth="9"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={ringOffset(score)}
            className="stroke-graphite"
          />
        </svg>
        <p className="absolute inset-0 grid place-content-center text-center">
          <span className="sr-only">Our score: </span>
          <span className="font-condensed text-5xl leading-none font-extrabold tracking-tight tabular-nums">
            {formatScore(score)}
          </span>
          <span className="mt-1 text-sm text-steel">out of 10</span>
        </p>
      </div>
      <p className="font-condensed text-2xl leading-tight font-bold tracking-tight lg:mt-4">{scoreLabel(score)}</p>
    </div>
  );
}

function Notes({ title, items, kind }: { title: string; items: string[]; kind: 'pro' | 'con' }): React.JSX.Element {
  const Badge = kind === 'pro' ? Plus : Minus;
  const Bullet = kind === 'pro' ? Check : X;
  return (
    <div>
      <h3 className="flex items-center gap-2.5 font-condensed text-2xl leading-tight font-bold tracking-tight">
        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-full ${
            kind === 'pro' ? 'bg-graphite text-paper' : 'border-2 border-graphite text-graphite'
          }`}
        >
          <Badge strokeWidth={2.5} className="size-4" />
        </span>
        {title}
      </h3>
      <ul className="mt-4 border-t-2 border-graphite">
        {items.map((item, index) => (
          <li key={`${index}-${item}`} className="flex gap-3 border-b border-hairline py-3 leading-snug text-pretty">
            <Bullet aria-hidden="true" strokeWidth={2.25} className="mt-0.5 size-4 shrink-0 text-steel" />
            <span className="min-w-0 break-words">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
