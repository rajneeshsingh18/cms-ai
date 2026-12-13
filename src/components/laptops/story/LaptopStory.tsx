import Image from 'next/image';
import LaptopIllustration from '@/components/LaptopIllustration';
import Countup from '@/components/phones/motion/Countup';
import type { LaptopDetail } from '@/lib/laptops/types';
import {
  INCH_MARK,
  chapterNumber,
  laptopStoryChapters,
  laptopStoryHeading,
  laptopStoryIntro,
  type LaptopStoryChapter,
  type LaptopStoryMark,
  type StoryStatPart,
} from './chapters';
import { DEVICE_BOX, batteryMark, chipMark, diagonalMark, dimensionMarks, gpuMark } from './geometry';

export interface LaptopStoryProps {
  laptop: LaptopDetail;
}

/** Strokes inside draw on together; the motion runtime scrubs the group's dash offset. */
function Strokes({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <g data-story-draw strokeDasharray="1 1.1" strokeDashoffset={0}>
      {children}
    </g>
  );
}

function ChipShapes({ mark }: { mark: ReturnType<typeof chipMark> }): React.JSX.Element {
  return (
    <Strokes>
      {(['story-halo', 'story-line'] as const).map((className) => (
        <g key={className} className={className}>
          <rect pathLength={1} {...mark.outer} />
          <rect pathLength={1} {...mark.inner} />
          <path pathLength={1} d={mark.pins} />
        </g>
      ))}
    </Strokes>
  );
}

function MarkShapes({ mark }: { mark: LaptopStoryMark }): React.JSX.Element | null {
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
    case 'chip':
      return <ChipShapes mark={chipMark()} />;
    case 'gpu':
      return <ChipShapes mark={gpuMark()} />;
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
            <rect key={cell.x} {...cell} className="story-cell" />
          ))}
        </>
      );
    }
    case 'dimensions': {
      const { thickness, depth } = dimensionMarks();
      return (
        <>
          {mark.thickness ? (
            <>
              <Strokes>
                <path pathLength={1} d={thickness.line + thickness.ticks} className="story-dim" />
              </Strokes>
              <text
                x={thickness.label.x}
                y={thickness.label.y}
                transform={`rotate(-90 ${thickness.label.x} ${thickness.label.y})`}
                textAnchor="middle"
                dominantBaseline="central"
                className="story-dim-label"
              >
                {mark.thickness}
              </text>
            </>
          ) : null}
          {mark.depth ? (
            <>
              <Strokes>
                <path pathLength={1} d={depth.line + depth.ticks} className="story-dim" />
              </Strokes>
              <text
                x={depth.label.x}
                y={depth.label.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="story-dim-label"
              >
                {mark.depth}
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
 * The decorative stage: the drawn laptop (front and side, plus one overlay per
 * chapter) or the admin's photo. Hidden from assistive technology; every fact
 * it shows is also in the chapter text.
 */
function StoryPlate({ laptop, chapters }: { laptop: LaptopDetail; chapters: LaptopStoryChapter[] }): React.JSX.Element {
  const photo = laptop.imageUrl?.trim() || null;
  return (
    <div aria-hidden="true" data-story-plate className="story-plate">
      <div className="story-stage blueprint rounded-screen border border-hairline bg-glass">
        <div data-story-device className="story-device">
          {photo ? (
            <div data-story-face="photo" className="story-face">
              <Image src={photo} alt="" fill sizes="(min-width: 64rem) 34rem, 20rem" className="object-contain" />
            </div>
          ) : (
            <>
              <div data-story-face="side" className="story-face">
                <LaptopIllustration view="side" colorHex={laptop.colorHex} className="block size-full" />
              </div>
              <div data-story-face="front" className="story-face">
                <LaptopIllustration colorHex={laptop.colorHex} className="block size-full" />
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
            <span className="ml-[0.12em] text-[0.4em] font-bold tracking-normal">{part.unit}</span>
          ) : null}
        </span>
      )}
    </>
  );
}

function Chapter({ chapter, index }: { chapter: LaptopStoryChapter; index: number }): React.JSX.Element {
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
 * The laptop scroll story (ADR-018, ADR-021): one chapter per area of the
 * spec sheet (display, processor, graphics, battery, design), each with a
 * giant number, beside a sticky plate that turns the drawn laptop to match
 * and shows its profile for the design chapter. All text comes from
 * laptopStoryChapters(); nothing is shown that the admin did not enter.
 *
 * Server-rendered and complete without JavaScript. The phone story's CSS and
 * motion runtime drive it (story.css here only sets the laptop's box and
 * faces); it renders nothing with fewer than two chapters.
 */
export default function LaptopStory({ laptop }: LaptopStoryProps): React.JSX.Element | null {
  const chapters = laptopStoryChapters(laptop);
  if (chapters.length === 0) return null;

  return (
    <section id="spec-story" aria-labelledby="spec-story-heading" data-story className="story story-laptop">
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
              {laptopStoryHeading(laptop.name)}
            </h2>
            <p className="mt-3 text-lg text-pretty text-steel">{laptopStoryIntro(chapters)}</p>
          </div>

          <div className="story-layout mt-8 md:mt-10">
            <StoryPlate laptop={laptop} chapters={chapters} />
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
