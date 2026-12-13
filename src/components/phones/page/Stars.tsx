import { useId } from 'react';
import { STAR_CELL, starClipPercent } from './helpers';

/** Five regular stars in 24-unit cells: outer radius 10, so each is 19.02 units wide and centred in its cell. */
function starRowPath(): string {
  const outer = 10;
  const inner = outer * 0.382;
  const cy = 12.95;
  let d = '';
  for (let star = 0; star < 5; star += 1) {
    const cx = star * STAR_CELL + STAR_CELL / 2;
    const points: string[] = [];
    for (let k = 0; k < 10; k += 1) {
      const radius = k % 2 === 0 ? outer : inner;
      const angle = ((-90 + k * 36) * Math.PI) / 180;
      points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`);
    }
    d += `M${points.join('L')}Z`;
  }
  return d;
}

const ROW_PATH = starRowPath();
const ROW_WIDTH = STAR_CELL * 5;

/**
 * A five-star row filled to an average, e.g. 4.4 of 5. Decorative: the
 * number is always written next to it, so assistive technology skips it.
 * Sized by font size (1em tall, 5em wide) and coloured by currentColor.
 */
export default function Stars({ value, className }: { value: number; className?: string }): React.JSX.Element {
  const clipId = `stars-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const filled = (starClipPercent(value) / 100) * ROW_WIDTH;
  return (
    <svg
      viewBox={`0 0 ${ROW_WIDTH} ${STAR_CELL}`}
      aria-hidden="true"
      focusable="false"
      className={`h-[1em] w-[5em] shrink-0 ${className ?? ''}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width={filled.toFixed(2)} height={STAR_CELL} />
        </clipPath>
      </defs>
      <path d={ROW_PATH} fill="currentColor" opacity="0.22" />
      <path d={ROW_PATH} fill="currentColor" clipPath={`url(#${clipId})`} />
    </svg>
  );
}
