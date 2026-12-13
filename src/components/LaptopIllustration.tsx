import { useId } from 'react';
import {
  DECK,
  HINGE,
  LAPTOP_VIEW,
  LID,
  LIP_HEIGHT,
  SCREEN,
  SIDE,
  TRACKPAD,
  WEBCAM,
  deckPoints,
  keyboardPath,
  sideLid,
} from '@/lib/laptops/art';
import { DEFAULT_BODY_HEX } from '@/lib/laptops/format';
import { mixHex } from '@/lib/phones/palettes';

export interface LaptopIllustrationProps {
  /** Body colour, #rrggbb. Falls back to a neutral graphite. */
  colorHex?: string;
  /** The open laptop seen from the front, or its profile. */
  view?: 'front' | 'side';
  className?: string;
  /** Accessible name. Omit when decorative: the drawing is then hidden from assistive technology. */
  title?: string;
}

const KEYS = keyboardPath();
const DECK_POINTS = deckPoints();

/**
 * A generic laptop drawn in SVG from one fact, the body colour (ADR-021). Lid
 * open, no brand marks and no real product's outline: it stands in when a
 * laptop has no photo, and gives the cards, the hero and the story one
 * consistent shape. Works in server and client components (no browser APIs).
 * Aspect ratio 4:3 (viewBox 400 × 300): size it with a width or a height.
 */
export default function LaptopIllustration({
  colorHex = DEFAULT_BODY_HEX,
  view = 'front',
  className,
  title,
}: LaptopIllustrationProps): React.JSX.Element {
  // useId keeps gradient ids unique when several laptops share a page.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = (name: string): string => `${uid}-${name}`;
  const base = /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex : DEFAULT_BODY_HEX;
  const light = mixHex(base, '#ffffff', 0.3);
  const shade = mixHex(base, '#000000', 0.34);
  const deep = mixHex(base, '#000000', 0.55);
  const rim = mixHex(base, '#ffffff', 0.55);
  const label = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const, focusable: false };
  const viewBox = `0 0 ${LAPTOP_VIEW.width} ${LAPTOP_VIEW.height}`;

  if (view === 'side') {
    const lid = sideLid();
    return (
      <svg viewBox={viewBox} className={className} {...label}>
        <defs>
          <linearGradient id={ref('base')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={light} />
            <stop offset="0.6" stopColor={base} />
            <stop offset="1" stopColor={shade} />
          </linearGradient>
          <linearGradient id={ref('lid')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={shade} />
            <stop offset="0.5" stopColor={base} />
            <stop offset="1" stopColor={rim} />
          </linearGradient>
        </defs>
        {SIDE.feet.map((foot) => (
          <rect key={foot.x} {...foot} rx="2" fill={deep} />
        ))}
        <rect {...SIDE.base} fill={`url(#${ref('base')})`} />
        <rect
          x={SIDE.base.x + 0.75}
          y={SIDE.base.y + 0.75}
          width={SIDE.base.width - 1.5}
          height={SIDE.base.height - 1.5}
          rx={SIDE.base.rx}
          fill="none"
          stroke={rim}
          strokeOpacity="0.5"
          strokeWidth="1.5"
        />
        {SIDE.ports.map((port) => (
          <rect key={port.x} {...port} fill="#060708" />
        ))}
        <rect {...lid} fill={`url(#${ref('lid')})`} />
        <rect
          x={lid.x + 0.75}
          y={lid.y + 0.75}
          width={lid.width - 1.5}
          height={lid.height - 1.5}
          rx={lid.rx}
          transform={lid.transform}
          fill="none"
          stroke={rim}
          strokeOpacity="0.5"
          strokeWidth="1.5"
        />
        <circle cx={SIDE.hinge.x} cy={SIDE.hinge.y} r="5" fill={deep} />
      </svg>
    );
  }

  return (
    <svg viewBox={viewBox} className={className} {...label}>
      <defs>
        <linearGradient id={ref('lidframe')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={rim} />
          <stop offset="0.5" stopColor={base} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <linearGradient id={ref('screen')} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={mixHex(base, '#ffffff', 0.5)} />
          <stop offset="0.48" stopColor={base} />
          <stop offset="1" stopColor={mixHex(base, '#000000', 0.72)} />
        </linearGradient>
        <linearGradient id={ref('glare')} x1="0" y1="0" x2="1" y2="0.7">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ref('deck')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={base} />
        </linearGradient>
        <clipPath id={ref('clip')}>
          <rect {...SCREEN} />
        </clipPath>
      </defs>
      {/* Lid */}
      <rect {...LID} fill={`url(#${ref('lidframe')})`} />
      <rect
        x={LID.x + 2.5}
        y={LID.y + 2.5}
        width={LID.width - 5}
        height={LID.height - 5}
        rx={LID.rx - 2}
        fill="#060708"
      />
      <g clipPath={`url(#${ref('clip')})`}>
        <rect {...SCREEN} fill={`url(#${ref('screen')})`} />
        <circle
          cx={SCREEN.x + SCREEN.width * 0.82}
          cy={SCREEN.y + SCREEN.height * 0.9}
          r="150"
          fill={mixHex(base, '#000000', 0.45)}
          fillOpacity="0.7"
        />
        <circle cx={SCREEN.x + 20} cy={SCREEN.y + 30} r="120" fill={mixHex(base, '#ffffff', 0.62)} fillOpacity="0.42" />
        <path d={`M${SCREEN.x} ${SCREEN.y}h190L${SCREEN.x} ${SCREEN.y + 150}z`} fill={`url(#${ref('glare')})`} />
      </g>
      <circle cx={WEBCAM.cx} cy={WEBCAM.cy} r={WEBCAM.r} fill="#030304" stroke="#1d2026" strokeWidth="1" />
      {/* Hinge and base */}
      <rect {...HINGE} fill={deep} />
      <polygon points={DECK_POINTS} fill={`url(#${ref('deck')})`} />
      <path
        d={`M${DECK.bottomLeft} ${DECK.bottom}H${DECK.bottomRight}v${LIP_HEIGHT}H${DECK.bottomLeft}z`}
        fill={shade}
      />
      <path
        d={`M${DECK.bottomLeft} ${DECK.bottom + LIP_HEIGHT}H${DECK.bottomRight}`}
        stroke={rim}
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <path d={KEYS} fill={deep} />
      <rect
        x={TRACKPAD.cx - TRACKPAD.width / 2}
        y={TRACKPAD.y}
        width={TRACKPAD.width}
        height={TRACKPAD.height}
        rx={TRACKPAD.rx}
        fill={mixHex(base, '#ffffff', 0.12)}
        stroke={shade}
        strokeOpacity="0.6"
        strokeWidth="1"
      />
    </svg>
  );
}
