'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { TEARDOWN_PART_IDS, TEARDOWN_PARTS, type TeardownPartId } from '@/lib/teardown';

/*
 * Drawing model. Every part is drawn in plan view: x runs across the phone
 * (0–150), y along it (0–300, top of the phone at 0). One affine projection
 * turns the plan into a raised three-quarter view, and each layer is pushed
 * down the screen by `index × gap`, set in CSS so explode/assemble is a
 * transition. Styles live in globals.css (`.td-*`).
 */
const PROJECTION = 'matrix(-0.62 0.36 0.86 0.2 0 0)';

function project([x, y]: [number, number]): [number, number] {
  return [-0.62 * x + 0.86 * y, 0.36 * x + 0.2 * y];
}

function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

const BODY = roundedRect(0, 0, 150, 300, 24);
const LENSES: [number, number][] = [
  [30, 30],
  [58, 30],
  [30, 58],
];
const dots = (from: number, count: number, y: number): string =>
  Array.from({ length: count }, (_, i) => `M${from + i * 6} ${y}h0`).join('');

interface Layer {
  /** The part's footprint; drawn twice (offset by `thickness`) to read as a slab. */
  outline: string;
  thickness: number;
  /** Where the numbered marker sits, in plan coordinates. */
  pin: [number, number];
  details: React.ReactNode;
}

const LAYERS: Record<TeardownPartId, Layer> = {
  display: {
    outline: BODY,
    thickness: 4,
    pin: [100, 250],
    details: (
      <>
        <path d={roundedRect(6, 6, 138, 288, 19)} fill="url(#td-screen)" />
        <path d="M98 6h30L42 294H12z" fill="#ffffff" opacity="0.1" />
        <rect x={62} y={13} width={26} height={8} rx={4} className="td-ink" />
      </>
    ),
  },
  frame: {
    outline: BODY,
    thickness: 7,
    pin: [100, 250],
    details: (
      <>
        <path d={roundedRect(8, 8, 134, 284, 17)} className="td-line" />
        <path d={roundedRect(18, 130, 114, 156, 10)} className="td-line" strokeDasharray="4 4" />
        <path d="M0 64h8M142 64h8M0 236h8M142 236h8" className="td-line" />
        <path d={dots(46, 5, 295) + dots(80, 5, 295)} className="td-line" strokeWidth={2.5} />
        <rect x={150} y={70} width={3} height={26} rx={1.5} className="td-soft" />
        <rect x={150} y={104} width={3} height={18} rx={1.5} className="td-soft" />
        <rect x={-3} y={84} width={3} height={34} rx={1.5} className="td-soft" />
      </>
    ),
  },
  board: {
    outline:
      'M90 10H132A8 8 0 0 1 140 18V110A8 8 0 0 1 132 118H18A8 8 0 0 1 10 110V92A8 8 0 0 1 18 84H74A8 8 0 0 0 82 76V18A8 8 0 0 1 90 10Z',
    thickness: 3,
    pin: [111, 45],
    details: (
      <>
        <rect x={92} y={26} width={38} height={38} rx={4} className="td-chip" />
        <rect x={94} y={72} width={34} height={14} rx={2} className="td-soft" />
        <rect x={20} y={92} width={28} height={18} rx={2} className="td-soft" />
        <rect x={56} y={92} width={18} height={18} rx={2} className="td-soft" />
        <rect x={86} y={94} width={44} height={14} rx={2} className="td-soft" />
        <path d="M48 101h8M74 101h12M111 64v8M98 18h26" className="td-line" />
      </>
    ),
  },
  cameras: {
    outline: roundedRect(14, 14, 60, 60, 12),
    thickness: 9,
    pin: [44, 44],
    details: (
      <>
        {LENSES.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r={11} className="td-soft" />
            <circle cx={cx} cy={cy} r={6} className="td-ink" />
          </g>
        ))}
        <circle cx={58} cy={58} r={4} className="td-face" />
      </>
    ),
  },
  battery: {
    outline: roundedRect(18, 130, 114, 156, 10),
    thickness: 6,
    pin: [75, 250],
    details: (
      <>
        <rect x={64} y={121} width={22} height={10} rx={2} className="td-soft" />
        <rect x={30} y={146} width={90} height={58} rx={4} className="td-soft" />
        <text x={75} y={172} textAnchor="middle" className="td-label">
          LI-ION
        </text>
        <text x={75} y={188} textAnchor="middle" className="td-label">
          5,000 mAh
        </text>
      </>
    ),
  },
  coil: {
    outline: 'M27 190a48 48 0 1 0 96 0a48 48 0 1 0-96 0Z',
    thickness: 2,
    pin: [75, 190],
    details: (
      <>
        <circle cx={75} cy={190} r={44} className="td-line" strokeDasharray="2 5" />
        {[38, 32, 26, 20].map((r) => (
          <circle key={r} cx={75} cy={190} r={r} className="td-coil" />
        ))}
        <rect x={70} y={237} width={10} height={28} rx={2} className="td-soft" />
      </>
    ),
  },
  back: {
    outline: BODY,
    thickness: 5,
    pin: [100, 250],
    details: (
      <>
        <path d={roundedRect(10, 10, 76, 76, 18)} className="td-soft" />
        {LENSES.map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r={12} className="td-face" />
            <circle cx={cx} cy={cy} r={8} className="td-ink" />
          </g>
        ))}
        <circle cx={58} cy={58} r={4} className="td-face" />
        <circle cx={75} cy={190} r={46} className="td-line" strokeDasharray="2 5" />
      </>
    ),
  },
};

function isPartId(value: unknown): value is TeardownPartId {
  return typeof value === 'string' && (TEARDOWN_PART_IDS as readonly string[]).includes(value);
}

const number = (index: number): string => String(index + 1).padStart(2, '0');

/**
 * Interactive exploded view of a phone. The numbered buttons are the
 * accessible control (keyboard and screen reader); clicking the drawing is a
 * pointer shortcut to the same state. Without JavaScript it renders exploded,
 * with the logic board described.
 */
export default function PhoneTeardown(): React.JSX.Element {
  const [activeId, setActiveId] = useState<TeardownPartId>('board');
  const [exploded, setExploded] = useState(true);
  const figureRef = useRef<HTMLDivElement>(null);

  const activeIndex = Math.max(
    0,
    TEARDOWN_PARTS.findIndex((part) => part.id === activeId),
  );
  const active = TEARDOWN_PARTS[activeIndex];

  // Take the phone apart as it scrolls into view (once). Skipped for reduced
  // motion, and when the section is already on screen at load.
  useEffect(() => {
    const figure = figureRef.current;
    if (!figure || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (figure.getBoundingClientRect().top < window.innerHeight * 0.75) return;
    setExploded(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setExploded(true);
        observer.disconnect();
      },
      { threshold: 0.45 },
    );
    observer.observe(figure);
    return () => observer.disconnect();
  }, []);

  const select = (id: TeardownPartId): void => {
    setActiveId(id);
    setExploded(true);
  };

  const onFigureClick = (event: React.MouseEvent<SVGSVGElement>): void => {
    const target = event.target instanceof Element ? event.target.closest('[data-part]') : null;
    const id = target?.getAttribute('data-part');
    if (isPartId(id)) select(id);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-12">
      <div ref={figureRef} className="td-figure" data-exploded={exploded}>
        <svg
          viewBox="-100 -14 366 466"
          role="img"
          aria-label={`Exploded view of a smartphone in ${TEARDOWN_PARTS.length} layers: ${TEARDOWN_PARTS.map((part) => part.name.toLowerCase()).join(', ')}.`}
          className="mx-auto block h-auto w-full max-w-[34rem] select-none"
          onClick={onFigureClick}
        >
          <defs>
            <linearGradient id="td-screen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--color-badge)' }} />
              <stop offset="0.55" stopColor="#2a0b08" />
              <stop offset="1" stopColor="#050506" />
            </linearGradient>
          </defs>
          <g className="td-stack">
            {/* Painted bottom-up, so each layer covers the one beneath it. */}
            {TEARDOWN_PARTS.map((part, index) => ({ part, index }))
              .reverse()
              .map(({ part, index }) => {
                const layer = LAYERS[part.id];
                return (
                  <g
                    key={part.id}
                    data-part={part.id}
                    data-active={part.id === activeId ? '' : undefined}
                    className="td-layer"
                    style={{ '--i': index } as React.CSSProperties}
                  >
                    <g transform={`translate(0 ${layer.thickness})`}>
                      <path d={layer.outline} transform={PROJECTION} className="td-side" />
                    </g>
                    <g transform={PROJECTION}>
                      <path d={layer.outline} className="td-face" />
                      {layer.details}
                    </g>
                  </g>
                );
              })}
            {/* Numbered markers sit above every layer and travel with their own. */}
            {TEARDOWN_PARTS.map((part, index) => {
              const [x, y] = project(LAYERS[part.id].pin);
              const current = part.id === activeId;
              return (
                <g
                  key={part.id}
                  data-part={part.id}
                  data-active={current ? '' : undefined}
                  className="td-pin"
                  style={{ '--i': index } as React.CSSProperties}
                >
                  {current ? <circle cx={x} cy={y} r={12} className="td-pulse" /> : null}
                  <circle cx={x} cy={y} r={12} />
                  <text x={x} y={y + 4} textAnchor="middle">
                    {index + 1}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={() => setExploded((value) => !value)}
            className="inline-flex h-11 items-center rounded-full border border-control bg-paper px-5 font-semibold text-graphite transition-colors hover:bg-glass"
          >
            {exploded ? 'Put it back together' : 'Take it apart'}
          </button>
        </div>
      </div>

      <div>
        <ol aria-label="Parts" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
          {TEARDOWN_PARTS.map((part, index) => {
            const current = part.id === activeId;
            return (
              <li key={part.id}>
                <button
                  type="button"
                  aria-pressed={current}
                  aria-controls="teardown-detail"
                  onClick={() => select(part.id)}
                  // Plain strings, not cn(): tailwind-merge would add ~8 KB to the homepage bundle.
                  className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[0.95rem] font-semibold transition-colors ${
                    current
                      ? 'border-graphite bg-graphite text-paper'
                      : 'border-hairline bg-paper text-graphite hover:border-control'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`text-sm tabular-nums ${current ? 'text-paper/70' : 'text-steel'}`}
                  >
                    {number(index)}
                  </span>
                  {part.name}
                </button>
              </li>
            );
          })}
        </ol>

        <div id="teardown-detail" className="mt-5 rounded-screen-sm border border-hairline bg-paper p-6">
          <div aria-live="polite" aria-atomic="true">
            <p className="text-sm font-semibold text-steel tabular-nums">
              Part {activeIndex + 1} of {TEARDOWN_PARTS.length}
            </p>
            <h3 className="mt-1 font-condensed text-4xl leading-none font-extrabold tracking-tight">{active.name}</h3>
            <p className="mt-3 text-lg text-pretty">{active.role}</p>
          </div>
          <h4 className="mt-6 text-sm font-semibold text-graphite">What to check before you buy</h4>
          <ul className="mt-2 space-y-2">
            {active.checks.map((check) => (
              <li key={check} className="flex gap-3">
                <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-badge" />
                {check}
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-hairline pt-4 text-sm text-steel">
            <span className="font-semibold text-graphite">Typical in 2026:</span> {active.typical}
          </p>
          <Link
            href={`/search?q=${encodeURIComponent(active.query)}`}
            prefetch={false}
            className="mt-3 inline-flex min-h-11 items-center font-semibold underline decoration-badge decoration-2 underline-offset-4"
          >
            Reviews that test the {active.name.toLowerCase()}
          </Link>
        </div>
      </div>
    </div>
  );
}
