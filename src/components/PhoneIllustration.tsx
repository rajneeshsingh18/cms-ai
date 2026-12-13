import { useId } from 'react';
import { clampLensCount, flashSlot, LENS_SLOTS, SIDE_KEYS } from '@/lib/phones/art';
import { DEFAULT_BODY_HEX } from '@/lib/phones/format';
import { mixHex } from '@/lib/phones/palettes';

export interface PhoneIllustrationProps {
  /** Body colour, #rrggbb. Falls back to a neutral graphite. */
  colorHex?: string;
  /** Rear cameras drawn on the back (0–5). */
  lensCount?: number;
  view?: 'front' | 'back';
  className?: string;
  /** Accessible name. Omit when decorative: the drawing is then hidden from assistive technology. */
  title?: string;
}

/**
 * A generic phone drawn in SVG from two facts, body colour and camera count
 * (ADR-016). No brand marks and no real product's outline: it stands in when
 * a phone has no photo, and gives the turntable, the story and the cards one
 * consistent shape. Works in server and client components (no browser APIs).
 * Aspect ratio 1:2 (viewBox 200 × 400): size it with a height or a width.
 */
export default function PhoneIllustration({
  colorHex = DEFAULT_BODY_HEX,
  lensCount = 3,
  view = 'back',
  className,
  title,
}: PhoneIllustrationProps): React.JSX.Element {
  // useId keeps gradient ids unique when several phones share a page.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ref = (name: string): string => `${uid}-${name}`;
  const base = /^#[0-9a-f]{6}$/i.test(colorHex) ? colorHex : DEFAULT_BODY_HEX;
  const light = mixHex(base, '#ffffff', 0.3);
  const shade = mixHex(base, '#000000', 0.34);
  const rim = mixHex(base, '#ffffff', 0.55);
  const label = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const, focusable: false };

  if (view === 'front') {
    return (
      <svg viewBox="0 0 200 400" className={className} {...label}>
        <defs>
          <linearGradient id={ref('frame')} x1="0" y1="0" x2="1" y2="1">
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
          <clipPath id={ref('clip')}>
            <rect x="15" y="11" width="170" height="378" rx="25" />
          </clipPath>
        </defs>
        {SIDE_KEYS.map(({ top, length }) => (
          <rect key={top} x="191" y={top} width="3.5" height={length} rx="1.75" fill={shade} />
        ))}
        <rect x="8" y="4" width="184" height="392" rx="32" fill={`url(#${ref('frame')})`} />
        <rect x="10.5" y="6.5" width="179" height="387" rx="29.5" fill="#060708" />
        <g clipPath={`url(#${ref('clip')})`}>
          <rect x="15" y="11" width="170" height="378" fill={`url(#${ref('screen')})`} />
          <circle cx="164" cy="332" r="132" fill={mixHex(base, '#000000', 0.45)} fillOpacity="0.7" />
          <circle cx="28" cy="96" r="112" fill={mixHex(base, '#ffffff', 0.62)} fillOpacity="0.42" />
          <path d="M15 11h120L15 210z" fill={`url(#${ref('glare')})`} />
        </g>
        <circle cx="100" cy="27" r="5.5" fill="#030304" stroke="#1d2026" strokeWidth="1" />
      </svg>
    );
  }

  // Layout shared with the 3D turntable (src/lib/phones/art.ts).
  const lenses = LENS_SLOTS.slice(0, clampLensCount(lensCount));
  const flash = flashSlot(lenses.length);

  return (
    <svg viewBox="0 0 200 400" className={className} {...label}>
      <defs>
        <linearGradient id={ref('body')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={base} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <linearGradient id={ref('glare')} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={ref('lens')} cx="0.38" cy="0.36" r="0.75">
          <stop offset="0" stopColor="#3b4a66" />
          <stop offset="0.45" stopColor="#10141c" />
          <stop offset="1" stopColor="#020304" />
        </radialGradient>
      </defs>
      {SIDE_KEYS.map(({ top, length }) => (
        <rect key={top} x="5.5" y={top} width="3.5" height={length} rx="1.75" fill={shade} />
      ))}
      <rect x="8" y="4" width="184" height="392" rx="32" fill={`url(#${ref('body')})`} />
      <rect
        x="8.75"
        y="4.75"
        width="182.5"
        height="390.5"
        rx="31.25"
        fill="none"
        stroke={rim}
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <path d="M8 150V36Q8 4 40 4h120z" fill={`url(#${ref('glare')})`} />
      {lenses.map(([cx, cy]) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="18" fill={shade} />
          <circle cx={cx} cy={cy} r="18" fill="none" stroke={rim} strokeOpacity="0.75" strokeWidth="2" />
          <circle cx={cx} cy={cy} r="12" fill={`url(#${ref('lens')})`} />
          <circle cx={cx - 4.5} cy={cy - 4.5} r="2.6" fill="#ffffff" fillOpacity="0.55" />
        </g>
      ))}
      {lenses.length > 0 ? (
        <circle cx={flash[0]} cy={flash[1]} r="5.5" fill="#fff4d8" stroke={rim} strokeOpacity="0.6" />
      ) : null}
    </svg>
  );
}
