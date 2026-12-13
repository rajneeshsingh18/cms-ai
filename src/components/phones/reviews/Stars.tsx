import { Star } from 'lucide-react';
import { MAX_RATING, ratingLabel, starFillPercent } from './rating';

interface StarsProps {
  /** 0–5; fractions (an average) fill part of a star. */
  value: number;
  /**
   * Visually hidden text read instead of the drawing. Defaults to "Rated 4 out
   * of 5 stars"; pass null when the number is already written out beside it.
   */
  label?: string | null;
  size?: 'sm' | 'md';
  className?: string;
}

const ICON_SIZE = { sm: 'size-4', md: 'size-6' } as const;
const SLOTS = Array.from({ length: MAX_RATING }, (_, index) => index);

/**
 * A row of five stars (ADR-020). Server component. Filled stars are
 * graphite and empty ones are control-grey outlines, so the shape, not only
 * the colour, shows the rating; the text equivalent is always present for
 * assistive technology. Whole ratings draw each star once; an average lays a
 * clipped row of filled stars over the outlines.
 */
export default function Stars({ value, label, size = 'sm', className = '' }: StarsProps): React.JSX.Element {
  const icon = `${ICON_SIZE[size]} shrink-0`;
  const text = label === undefined ? ratingLabel(value) : label;
  const whole = Number.isInteger(value);

  return (
    <span className={`inline-flex items-center ${className}`}>
      <span aria-hidden="true" className="relative inline-flex">
        {whole ? (
          SLOTS.map((slot) =>
            slot < value ? (
              <Star key={slot} className={`${icon} fill-current text-graphite`} strokeWidth={1.75} />
            ) : (
              <Star key={slot} className={`${icon} text-control`} strokeWidth={1.75} />
            ),
          )
        ) : (
          <>
            {SLOTS.map((slot) => (
              <Star key={slot} className={`${icon} text-control`} strokeWidth={1.75} />
            ))}
            <span
              className="absolute inset-y-0 left-0 flex overflow-hidden text-graphite"
              style={{ width: `${starFillPercent(value)}%` }}
            >
              {SLOTS.map((slot) => (
                <Star key={slot} className={`${icon} fill-current`} strokeWidth={1.75} />
              ))}
            </span>
          </>
        )}
      </span>
      {text ? <span className="sr-only">{text}</span> : null}
    </span>
  );
}
