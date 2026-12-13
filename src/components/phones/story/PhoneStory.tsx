import Image from 'next/image';
import PhoneIllustration from '@/components/PhoneIllustration';
import Countup from '@/components/phones/motion/Countup';
import type { PhoneDetail } from '@/lib/phones/types';
import {
  INCH_MARK,
  chapterNumber,
  storyChapters,
  storyHeading,
  storyIntro,
  type StoryChapter,
  type StoryMark,
  type StoryStatPart,
} from './chapters';
import { DEVICE_BOX, batteryMark, chipMark, diagonalMark, dimensionMarks, lensCentres } from './geometry';

export interface PhoneStoryProps {
  phone: PhoneDetail;
}

/** Strokes inside draw on together; ../motion/runtime.ts scrubs the group's dash offset. */
function Strokes({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <g data-story-draw strokeDasharray="1 1.1" strokeDashoffset={0}>
      {children}
    </g>
  );
}

function MarkShapes({ mark }: { mark: StoryMark }): React.JSX.Element | null {
  switch (mark.kind) {
    case 'diagonal': {
      const { line, ticks, label } = diagonalMark();
      const width = 30 + mark.label.length * 13;
      return (
        <>
          <Strokes>
            <path pathLength={1} d={line + ticks} className="story-halo" />
            <path pathLength={1} d={line + ticks} className="story-line" />
          </Strokes>
          <rect x={label.x - width / 2} y={label.y - 19} width={width} height={38} rx={19} className="story-pill" />
          <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central" className="story-label">
            {mark.label}
          </text>
        </>
      );
    }
    case 'chip': {
      const { outer, inner, pins } = chipMark();
      return (
        <Strokes>
          {(['story-halo', 'story-line'] as const).map((className) => (
            <g key={className} className={className}>
              <rect pathLength={1} {...outer} />
              <rect pathLength={1} {...inner} />
              <path pathLength={1} d={pins} />
            </g>
          ))}
        </Strokes>
      );
    }
    case 'lenses':
      return (
        <>
          {lensCentres(mark.count).map(({ x, y }) => (
            <Strokes key={`${x}-${y}`}>
              {(['story-halo', 'story-line'] as const).map((className) => (
                <circle
                  key={className}
                  pathLength={1}
                  cx={x}
                  cy={y}
                  r={25}
                  transform={`rotate(-90 ${x} ${y})`}
                  className={className}
                />
              ))}
            </Strokes>
          ))}
        </>
      );
    case 'battery': {
      const { body, terminal, cells } = batteryMark();
      return (
        <>
          <Strokes>
            {(['story-halo', 'story-line'] as const).map((className) => (
              <g key={className} className={className}>
                <rect pathLength={1} {...body} />
                <rect pathLength={1} {...terminal} />
              </g>
            ))}
          </Strokes>
          {cells.map((cell) => (
            <rect key={cell.y} {...cell} className="story-cell" />
          ))}
        </>
      );
    }
    case 'dimensions': {
      const { height, width } = dimensionMarks();
      return (
        <>
          {mark.height ? (
            <>
              <Strokes>
                <path pathLength={1} d={height.line + height.ticks} className="story-dim" />
              </Strokes>
              <text
                x={height.label.x}
                y={height.label.y}
                transform={`rotate(-90 ${height.label.x} ${height.label.y})`}
                textAnchor="middle"
                dominantBaseline="central"
                className="story-dim-label"
              >
                {mark.height}
              </text>
            </>
          ) : null}
          {mark.width ? (
            <>
              <Strokes>
                <path pathLength={1} d={width.line + width.ticks} className="story-dim" />
              </Strokes>
              <text
                x={width.label.x}
                y={width.label.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="story-dim-label"
              >
                {mark.width}
              </text>
            </>
          ) : null}
        </>
      );
    }
    default:
      return null;
  }
}

/**
 * The decorative stage: the drawn phone (both sides, plus one overlay per
 * chapter) or the admin's photo. Hidden from assistive technology; every fact
 * it shows is also in the chapter text.
 */
function StoryPlate({ phone, chapters }: { phone: PhoneDetail; chapters: StoryChapter[] }): React.JSX.Element {
  const photo = phone.imageUrl?.trim() || null;
  return (
    <div aria-hidden="true" data-story-plate className="story-plate">
      <div className="story-stage blueprint rounded-screen border border-hairline bg-glass">
        <div data-story-device className="story-device">
          {photo ? (
            <div data-story-face="photo" className="story-face">
              <Image src={photo} alt="" fill sizes="(min-width: 64rem) 26rem, 15rem" className="object-contain" />
            </div>
          ) : (
            <>
              <div data-story-face="back" className="story-face">
                <PhoneIllustration
                  view="back"
                  colorHex={phone.colorHex}
                  lensCount={phone.rearLensCount}
                  className="block size-full"
                />
              </div>
              <div data-story-face="front" className="story-face">
                <PhoneIllustration view="front" colorHex={phone.colorHex} className="block size-full" />
              </div>
              <svg viewBox={`0 0 ${DEVICE_BOX.width} ${DEVICE_BOX.height}`} focusable="false" className="story-marks">
                {chapters.map((chapter) =>
                  chapter.mark ? (
                    <g key={chapter.id} data-story-mark={chapter.id} className="story-mark">
                      <MarkShapes mark={chapter.mark} />
                    </g>
                  ) : null,
                )}
              </svg>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatPart({ part, first }: { part: StoryStatPart; first: boolean }): React.JSX.Element {
  return (
    <>
      {first ? null : <span className="text-[0.5em] text-control">·</span>}
      {part.value === null ? (
        <span>{part.text}</span>
      ) : (
        <span className="whitespace-nowrap">
          <Countup value={part.value} decimals={part.decimals} />
          {part.unit === INCH_MARK ? (
            INCH_MARK
          ) : part.unit ? (
            // Graphite, not steel: dimmed to STORY_DIM, the unit must still meet 3:1 as large text.
            <span className="ml-[0.12em] text-[0.4em] font-bold tracking-normal">{part.unit}</span>
          ) : null}
        </span>
      )}
    </>
  );
}

function Chapter({ chapter, index }: { chapter: StoryChapter; index: number }): React.JSX.Element {
  const { plate, stat } = chapter;
  const numeric = stat.parts.some((part) => part.value !== null);
  return (
    <li
      data-story-chapter={chapter.id}
      data-story-view={plate.view}
      data-story-rotate={plate.rotate}
      data-story-scale={plate.scale}
      data-story-x={plate.x}
      data-story-y={plate.y}
      className="story-chapter relative pb-12 pl-10 last:pb-2 lg:pb-16"
    >
      <span
        aria-hidden="true"
        className="absolute top-[3px] left-[5px] size-3.5 rounded-full border-2 border-control bg-paper"
      />
      <span
        aria-hidden="true"
        data-story-tick
        className="story-tick absolute top-[3px] left-[5px] size-3.5 rounded-full bg-badge"
      />
      <h3>
        <span className="flex items-center gap-2 text-sm font-semibold text-steel">
          <span aria-hidden="true" className="text-graphite tabular-nums">
            {chapterNumber(index)}
          </span>
          <span aria-hidden="true" className="h-px w-5 bg-control" />
          {chapter.kicker}
        </span>
        <span className="sr-only">: </span>
        <span className="mt-1.5 block text-xl leading-snug font-bold text-balance text-graphite sm:text-2xl">
          {chapter.title}
        </span>
      </h3>
      <p
        data-story-stat
        className={`mt-4 font-condensed font-extrabold tracking-tight text-graphite ${
          numeric
            ? 'text-[length:clamp(3.5rem,17cqi,7.5rem)] leading-[0.9]'
            : 'text-[length:clamp(2.25rem,9cqi,3.75rem)] leading-[0.95] text-balance'
        }`}
      >
        <span aria-hidden="true" className="flex flex-wrap items-baseline gap-x-[0.2em] gap-y-1">
          {stat.parts.map((part, i) => (
            <StatPart key={i} part={part} first={i === 0} />
          ))}
        </span>
        <span className="sr-only">{stat.label}</span>
      </p>
      {chapter.facts.length > 0 ? (
        <dl className="mt-6 border-t border-hairline">
          {chapter.facts.map((fact, i) => (
            <div
              key={i}
              className="grid gap-x-6 gap-y-0.5 border-b border-hairline py-2.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]"
            >
              <dt className="text-sm font-semibold text-steel">{fact.label}</dt>
              <dd className="text-[0.95rem] text-graphite">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}

/**
 * The scroll story (ADR-018): one chapter per area of the spec sheet
 * (display, performance, cameras, battery, design), each with a giant number,
 * beside a sticky plate that turns the drawn phone to match. All text comes
 * from storyChapters(); nothing is shown that the admin did not enter.
 *
 * Server-rendered and complete without JavaScript. story.css picks the layout
 * before first paint; ../motion/PhoneMotion.tsx scrubs the plate and
 * highlights the active chapter through the data-story-* attributes
 * documented in ../motion/runtime.ts. Renders nothing with fewer than two
 * chapters.
 */
export default function PhoneStory({ phone }: PhoneStoryProps): React.JSX.Element | null {
  const chapters = storyChapters(phone);
  if (chapters.length === 0) return null;

  return (
    <section id="spec-story" aria-labelledby="spec-story-heading" data-story className="story">
      {/* The story sets its own container (the page renders it full width). */}
      <div className="page-container">
        <div className="border-t border-hairline py-10 md:py-14">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-sm font-semibold text-steel">
              <span aria-hidden="true" className="size-2 rounded-full bg-badge" />
              Spec story
            </p>
            <h2
              id="spec-story-heading"
              className="mt-2 font-condensed text-4xl font-extrabold tracking-tight text-balance"
            >
              {storyHeading(phone.name)}
            </h2>
            <p className="mt-3 text-lg text-pretty text-steel">{storyIntro(chapters)}</p>
          </div>

          <div className="story-layout mt-8 md:mt-10">
            <StoryPlate phone={phone} chapters={chapters} />
            <div className="story-track relative @container">
              <div aria-hidden="true" className="absolute top-2.5 bottom-0 left-[11px] w-0.5 bg-hairline">
                <div data-story-rail className="story-rail-fill absolute inset-0 origin-top bg-badge" />
              </div>
              <ol data-story-chapters aria-label="Chapters" className="relative">
                {chapters.map((chapter, index) => (
                  <Chapter key={chapter.id} chapter={chapter} index={index} />
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
