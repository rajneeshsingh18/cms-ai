import { createElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { autoHeadline, DEFAULT_BODY_HEX, formatNumber, formatScore } from '@/lib/phones/format';
import { getPalette, mixHex, type PosterTokens } from '@/lib/phones/palettes';
import type { PhoneDetail } from '@/lib/phones/types';
import { siteConfig } from '@/lib/site';

/**
 * The 1200×630 share card of a phone page (src/app/(public)/phones/[slug]/opengraph-image.tsx).
 *
 * Built with createElement rather than JSX so that tests/unit/phones-listing.test.ts
 * can render it through ImageResponse (Vitest cannot compile .tsx here).
 *
 * Satori's limits shape it:
 * - The only font is the Noto Sans Regular bundled with next/og. Bold is drawn
 *   with a text stroke. For any glyph the font lacks, next/og would fetch a
 *   font from Google Fonts at render time, or an emoji from a CDN (a failed
 *   emoji fetch fails the render), so all text goes through cardText() and the
 *   price's rupee sign is an SVG.
 * - Every element with more than one child is a flex container.
 * - No z-index: later siblings paint on top, so the order is band, phone, copy.
 * - The light poster palette, since a shared image has no theme.
 */

export const SHARE_CARD_SIZE = { width: 1200, height: 630 } as const;

/** The site's red badge (`--color-badge`, light theme), as in src/app/opengraph-image.tsx. */
const SITE_BADGE = '#d92d20';

export interface ShareCard {
  /** Which device is drawn on the right; phones unless said otherwise (ADR-021). */
  device?: 'phone' | 'laptop';
  colors: PosterTokens;
  /** The upper-case line above the name: the brand. */
  eyebrow: string;
  /** The model name, set huge. */
  title: string;
  /** Key specs on one line, may be empty. */
  keyLine: string;
  /** Text on the diagonal band. */
  band: string;
  priceFrom: number | null;
  score: number | null;
  bodyHex: string;
  /** Rear lenses on the phone's back; ignored for a laptop. */
  lensCount: number;
}

/** "Google" + "Google Pixel 9 Pro" → "Pixel 9 Pro": the brand is already on the line above. */
export function modelTitle(brand: string, model: string): string {
  const b = brand.trim();
  const m = model.trim();
  return b && m.toLowerCase().startsWith(`${b.toLowerCase()} `) ? m.slice(b.length + 1).trim() : m;
}

/** Shorter names get bigger type (sizes before the title's horizontal squeeze); past two lines it is clamped. */
export function titleFontSize(title: string): number {
  const length = title.length;
  if (length <= 9) return 140;
  if (length <= 12) return 120;
  if (length <= 16) return 104;
  if (length <= 24) return 88;
  return 72;
}

/** Band type that fits the longest headline the admin form allows (32 characters) in the band's 790 px. */
export function bandFontSize(text: string): number {
  if (text.length <= 22) return 46;
  if (text.length <= 27) return 40;
  return 32;
}

/** Text for the band when the phone has neither a headline nor a standout spec. */
export const BAND_FALLBACK = 'Full specifications';

/**
 * One character the bundled font draws: its cmap (checked against
 * next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf), less control
 * characters, the invisible U+200B and U+FEFF, and the replacement character.
 */
const IN_FONT =
  /^[\x20-\x7E\xA0-\xFF\u{131}\u{152}\u{153}\u{2BB}\u{2BC}\u{2C6}\u{2DA}\u{2DC}\u{2002}\u{2009}\u{2013}\u{2014}\u{2018}-\u{201A}\u{201C}-\u{201E}\u{2022}\u{2026}\u{2032}\u{2033}\u{2039}\u{203A}\u{2044}\u{2074}\u{20AC}\u{2122}\u{2212}\u{2215}]$/u;

const DECIMAL_DIGIT = /^\p{Nd}$/u;

/**
 * A decimal digit's value in any script: ७ (Devanagari) → 7. Unicode encodes
 * every script's digits as runs of ten, 0 to 9 in order, so the value is the
 * distance from the start of the run (adjacent runs, as in the mathematical
 * digits, are each ten long).
 */
function digitValue(char: string): number {
  const point = char.codePointAt(0) ?? 0;
  let start = point;
  while (DECIMAL_DIGIT.test(String.fromCodePoint(start - 1))) start -= 1;
  return (point - start) % 10;
}

function drawable(char: string): string {
  if (IN_FONT.test(char)) return char;
  // A letter or digit keeps its plain form when the font has that: Ÿ → Y, ő → o, full-width ５ → 5.
  // Symbols are not decomposed, which could change their meaning (≠ would become =).
  if (/^[\p{L}\p{Nd}]$/u.test(char)) {
    const plain = char.normalize('NFKD').replace(/\p{M}/gu, '');
    if (plain && Array.from(plain).every((c) => IN_FONT.test(c))) return plain;
  }
  // Digits in other scripts keep their value, so a price or model number never loses a digit.
  if (DECIMAL_DIGIT.test(char)) return String(digitValue(char));
  // Letters, marks and invisible joiners vanish, keeping words whole; a symbol or emoji leaves a
  // space, so "Fast→faster" does not run together.
  return /^[\p{L}\p{M}\p{Cf}]$/u.test(char) ? '' : ' ';
}

/**
 * Admin text as the bundled font can draw it, so rendering a card never goes
 * to the network: ₹ becomes "Rs", hyphens the font lacks become "-", and any
 * other character outside the font is simplified or dropped. Whitespace is
 * collapsed and trimmed.
 */
export function cardText(text: string): string {
  const prepared = text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/(?<=[\p{L}\p{N}])₹/gu, ' ₹')
    .replace(/₹ ?/g, 'Rs ')
    .replace(/[\u{2010}-\u{2012}]/gu, '-');
  let drawn = '';
  for (const char of prepared) drawn += drawable(char);
  return drawn.replace(/ {2,}/g, ' ').trim();
}

/** Upper case where the font has it: ÿ becomes Y, as Ÿ is not in the font; µ has no capital there and stays. */
export function cardUpperCase(text: string): string {
  return Array.from(cardText(text), (char) => cardText(char.toUpperCase()) || char).join('');
}

type CardPhone = Pick<
  PhoneDetail,
  | 'brand'
  | 'model'
  | 'palette'
  | 'keyLine'
  | 'headline'
  | 'specs'
  | 'priceFrom'
  | 'score'
  | 'colorHex'
  | 'rearLensCount'
>;

export function phoneShareCard(phone: CardPhone): ShareCard {
  return {
    colors: getPalette(phone.palette).light,
    eyebrow: cardText(phone.brand),
    title: modelTitle(cardText(phone.brand), cardText(phone.model)),
    keyLine: cardText(phone.keyLine),
    // A headline with nothing drawable (only emoji, say) falls back like an empty one.
    band: cardText(phone.headline ?? '') || cardText(autoHeadline(phone.specs) ?? '') || BAND_FALLBACK,
    priceFrom: phone.priceFrom !== null && phone.priceFrom > 0 ? phone.priceFrom : null,
    score: phone.score,
    bodyHex: phone.colorHex || DEFAULT_BODY_HEX,
    lensCount: phone.rearLensCount,
  };
}

/**
 * A neutral card with no phone behind it. The phone card route no longer draws
 * it: a slug with no published phone redirects to the site-wide card instead.
 */
export function fallbackShareCard(): ShareCard {
  return {
    colors: getPalette('graphite').light,
    eyebrow: 'Mobile phones',
    title: 'Specs, prices and reviews',
    keyLine: siteConfig.description,
    band: BAND_FALLBACK,
    priceFrom: null,
    score: null,
    bodyHex: DEFAULT_BODY_HEX,
    lensCount: 3,
  };
}

function div(style: CSSProperties, ...children: ReactNode[]): ReactElement {
  return createElement('div', { style: { display: 'flex', ...style } }, ...children);
}

/** Simulated bold: the font file has one weight, so glyphs get an outline in their own colour. */
const heavy = (color: string, width: number): CSSProperties => ({
  WebkitTextStrokeWidth: width,
  WebkitTextStrokeColor: color,
});

/** The rupee sign, drawn: the bundled font has no ₹ glyph. */
function rupee(color: string, height: number): ReactElement {
  return createElement(
    'svg',
    {
      width: Math.round((height * 50) / 86),
      height,
      viewBox: '0 0 50 86',
      fill: 'none',
      stroke: color,
      strokeWidth: 8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    createElement('path', { d: 'M5 6H45M5 26H45M5 6H17C31 6 37 13 37 26C37 39 29 46 15 46H7L37 80' }),
  );
}

/** 1 to 3 lenses stacked, 4 or more as a 2×2 grid. */
function cameraIsland(bodyHex: string, lensCount: number): ReactElement {
  const count = Math.min(4, Math.max(1, lensCount));
  const lens = 40;
  const gap = 10;
  const pad = 12;
  const border = 2;
  const columns = count === 4 ? 2 : 1;
  const rows = Math.ceil(count / columns);
  // Satori sizes boxes border-box: the border and padding come out of width and height.
  const side = (cells: number): number => 2 * (pad + border) + cells * lens + (cells - 1) * gap;
  const lenses = Array.from({ length: count }, () =>
    div(
      {
        width: lens,
        height: lens,
        borderRadius: lens,
        background: '#0d0f12',
        border: `4px solid ${mixHex(bodyHex, '#ffffff', 0.35)}`,
        alignItems: 'center',
        justifyContent: 'center',
      },
      div({ width: 12, height: 12, borderRadius: 12, background: '#3c4b5e' }),
    ),
  );
  return div(
    {
      position: 'absolute',
      top: 22,
      left: 22,
      width: side(columns),
      height: side(rows),
      padding: pad,
      flexWrap: 'wrap',
      gap,
      borderRadius: 30,
      background: mixHex(bodyHex, '#000000', 0.22),
      border: `${border}px solid ${mixHex(bodyHex, '#000000', 0.4)}`,
    },
    ...lenses,
  );
}

/** A generic phone seen from the back, from divs only. */
function phoneShape(bodyHex: string, lensCount: number): ReactElement {
  return div(
    {
      position: 'absolute',
      top: 84,
      right: 96,
      width: 236,
      height: 472,
      borderRadius: 44,
      border: `4px solid ${mixHex(bodyHex, '#000000', 0.4)}`,
      backgroundImage: `linear-gradient(135deg, ${mixHex(bodyHex, '#ffffff', 0.22)} 0%, ${bodyHex} 48%, ${mixHex(bodyHex, '#000000', 0.28)} 100%)`,
      boxShadow: '0 28px 56px rgba(0, 0, 0, 0.28)',
    },
    cameraIsland(bodyHex, lensCount),
    div({
      position: 'absolute',
      top: 30,
      right: 30,
      width: 16,
      height: 16,
      borderRadius: 16,
      background: '#f4e6bd',
      border: `2px solid ${mixHex(bodyHex, '#000000', 0.35)}`,
    }),
  );
}

/** A generic laptop, lid open, from divs only: a dark screen in a lid above a wider base. */
function laptopShape(bodyHex: string): ReactElement {
  const lidWidth = 330;
  const lidHeight = 206;
  const top = 96;
  const right = 72;
  return div(
    {
      position: 'absolute',
      top,
      right,
      width: lidWidth + 40,
      height: lidHeight + 46,
      flexDirection: 'column',
      alignItems: 'center',
    },
    div(
      {
        width: lidWidth,
        height: lidHeight,
        borderRadius: 18,
        padding: 10,
        border: `3px solid ${mixHex(bodyHex, '#000000', 0.4)}`,
        backgroundImage: `linear-gradient(135deg, ${mixHex(bodyHex, '#ffffff', 0.3)} 0%, ${bodyHex} 50%, ${mixHex(bodyHex, '#000000', 0.3)} 100%)`,
        boxShadow: '0 24px 48px rgba(0, 0, 0, 0.26)',
      },
      div({
        width: '100%',
        height: '100%',
        borderRadius: 8,
        backgroundImage: `linear-gradient(140deg, ${mixHex(bodyHex, '#ffffff', 0.18)} 0%, ${mixHex(bodyHex, '#000000', 0.55)} 55%, #050607 100%)`,
        border: '3px solid #060708',
      }),
    ),
    div({ width: 280, height: 8, background: mixHex(bodyHex, '#000000', 0.55) }),
    div(
      {
        width: lidWidth + 40,
        height: 34,
        borderRadius: 10,
        border: `3px solid ${mixHex(bodyHex, '#000000', 0.4)}`,
        backgroundImage: `linear-gradient(180deg, ${mixHex(bodyHex, '#ffffff', 0.28)} 0%, ${bodyHex} 100%)`,
        alignItems: 'center',
        justifyContent: 'center',
      },
      div({ width: 90, height: 12, borderRadius: 4, background: mixHex(bodyHex, '#ffffff', 0.14) }),
    ),
  );
}

function scoreBadge(score: number, colors: PosterTokens, device: 'phone' | 'laptop'): ReactElement {
  return div(
    {
      // Phones: a sticker on the plain middle of the back, clear of the cameras and the copy.
      // Laptops: over the lower corner of the lid, clear of the base.
      position: 'absolute',
      top: device === 'laptop' ? 236 : 292,
      right: device === 'laptop' ? 60 : 270,
      width: 150,
      height: 150,
      borderRadius: 150,
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: colors.ink,
      color: colors.paper,
      border: `6px solid ${colors.paper}`,
    },
    div({ fontSize: 60, lineHeight: 1, letterSpacing: -1, ...heavy(colors.paper, 2) }, formatScore(score)),
    div({ marginTop: 6, fontSize: 17, letterSpacing: 2 }, 'OUR SCORE'),
  );
}

export function shareCardElement(card: ShareCard): ReactElement {
  const { colors } = card;
  const device = card.device ?? 'phone';
  // Normalised again here, at the boundary with next/og, so no ShareCard can make it fetch a glyph.
  const title = cardText(card.title);
  const keyLine = cardText(card.keyLine);
  const bandText = cardUpperCase(card.band);
  const titleSize = titleFontSize(title);

  const band = div(
    {
      position: 'absolute',
      left: -60,
      bottom: 34,
      width: 1320,
      height: 100,
      alignItems: 'center',
      paddingLeft: 124,
      background: colors.band,
      color: colors.bandInk,
      transform: 'rotate(-3deg)',
    },
    div(
      {
        fontSize: bandFontSize(bandText),
        letterSpacing: 3,
        maxWidth: 790,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        ...heavy(colors.bandInk, 1.5),
      },
      bandText,
    ),
  );

  const price =
    card.priceFrom === null
      ? null
      : div(
          { flexDirection: 'column' },
          div({ fontSize: 22, letterSpacing: 4, color: colors.muted }, 'FROM'),
          div(
            { alignItems: 'center', marginTop: 4, color: colors.ink },
            rupee(colors.ink, 44),
            div({ marginLeft: 12, fontSize: 58, lineHeight: 1, ...heavy(colors.ink, 2) }, formatNumber(card.priceFrom)),
          ),
        );

  const copy = div(
    {
      position: 'absolute',
      top: 52,
      left: 64,
      width: 700,
      height: 430,
      flexDirection: 'column',
      justifyContent: 'space-between',
    },
    div(
      { flexDirection: 'column' },
      div(
        { alignItems: 'center', fontSize: 28, letterSpacing: 5, color: colors.ink },
        div({ width: 16, height: 16, borderRadius: 16, marginRight: 14, background: colors.accent }),
        div({ ...heavy(colors.ink, 0.8) }, cardUpperCase(card.eyebrow)),
      ),
      // No condensed face is available: the name is laid out 820 px wide and squeezed to 84 %, so it
      // wraps and clamps at the 689 px it is drawn at.
      createElement(
        'div',
        {
          style: {
            display: 'block',
            marginTop: 10,
            width: 820,
            fontSize: titleSize,
            lineHeight: 1,
            letterSpacing: -Math.round(titleSize * 0.02),
            color: colors.ink,
            lineClamp: 2,
            transform: 'scaleX(0.84)',
            transformOrigin: 'left top',
            ...heavy(colors.ink, Math.max(2, Math.round(titleSize / 30))),
          },
        },
        title,
      ),
      keyLine
        ? createElement(
            'div',
            {
              style: {
                display: 'block',
                marginTop: 22,
                maxWidth: 640,
                fontSize: 27,
                lineHeight: 1.3,
                color: colors.muted,
                lineClamp: 2,
              },
            },
            keyLine,
          )
        : null,
    ),
    price ?? div({}),
  );

  return div(
    {
      position: 'relative',
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      background: colors.paper,
      color: colors.ink,
    },
    band,
    device === 'laptop' ? laptopShape(card.bodyHex) : phoneShape(card.bodyHex, card.lensCount),
    card.score === null ? null : scoreBadge(card.score, colors, device),
    div(
      { position: 'absolute', top: 30, right: 56, alignItems: 'center', fontSize: 22, color: colors.muted },
      siteConfig.name,
      // The site's mark, as on the header and the default share card.
      div({ width: 9, height: 9, borderRadius: 9, marginLeft: 5, marginTop: -12, background: SITE_BADGE }),
    ),
    copy,
  );
}
