interface CountupProps {
  value: number;
  /** Decimal places, e.g. 1 for a 6.8-inch screen. */
  decimals?: number;
  className?: string;
}

const formatters = new Map<number, Intl.NumberFormat>();

/** en-IN grouping (5,000 · 1,24,999), the same digits as src/lib/phones/format.ts. */
export function formatCountup(value: number, decimals = 0): string {
  let formatter = formatters.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    formatters.set(decimals, formatter);
  }
  return formatter.format(value);
}

/**
 * A number that counts up when it scrolls into view (ADR-018). The server
 * renders the final value, so it is right without JavaScript. Assistive
 * technology reads a stable copy; the animated copy is hidden from it, so a
 * screen reader never announces a half-counted number.
 */
export default function Countup({ value, decimals = 0, className }: CountupProps): React.JSX.Element {
  const text = formatCountup(value, decimals);
  return (
    <span className={className}>
      <span aria-hidden="true" data-countup={value} data-countup-decimals={decimals} className="tabular-nums">
        {text}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
