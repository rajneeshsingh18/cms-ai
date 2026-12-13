/**
 * Motion contract for phone pages (ADR-018).
 *
 * Server-rendered markup opts in with these data attributes, and the lazy GSAP
 * layer (./PhoneMotion.tsx) reads them after the reader's first scroll. Rules
 * for markup:
 *
 * - The page must look complete and correct without JavaScript and with
 *   prefers-reduced-motion. Every attribute describes motion *towards* the
 *   state the server already rendered; nothing is hidden in CSS up front.
 * - Never mark the H1, the hero image or anything else in the first viewport.
 *   PhoneMotion only animates elements that start below the viewport, so
 *   nothing on screen ever flashes or shifts.
 * - Motion uses opacity and transform only, never visibility or display:
 *   content that has not been revealed yet stays focusable and readable.
 *
 * In JSX write the bare attribute (`<div data-reveal>`); React renders it as
 * data-reveal="true", and PhoneMotion only checks that it is present.
 */
export const MOTION = {
  /** Fades in and rises 12 px as it enters the viewport. */
  reveal: 'data-reveal',
  /** On a container: its direct children reveal one after another. */
  stagger: 'data-reveal-stagger',
  /**
   * An SVG shape with pathLength="1", stroke-dasharray="1" and its final
   * stroke-dashoffset rendered by the server. The stroke draws on from empty.
   */
  draw: 'data-draw',
  /**
   * A bar rendered at its final length with an inline `transform: scaleX(v)`
   * and `transform-origin: left` (not Tailwind's scale-x-*, which uses the
   * separate `scale` property). It grows from zero.
   */
  grow: 'data-grow',
  /** Set by <Countup>; do not write it by hand. Value: the target number. */
  countup: 'data-countup',
} as const;

/** CSS selector for each attribute, for PhoneMotion. */
export const MOTION_SELECTORS = Object.fromEntries(
  Object.entries(MOTION).map(([key, attribute]) => [key, `[${attribute}]`]),
) as { [K in keyof typeof MOTION]: string };
