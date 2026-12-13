import { buildLaptopSpecTable, formatMeasure, formatNumber } from '@/lib/laptops/format';
import type { LaptopSpecs, LaptopVariant } from '@/lib/laptops/types';
import type { SpecRow } from '@/lib/devices/format';

/**
 * Pure helpers for the laptop page (/laptops/[slug]): the hero's figure
 * bubbles and the design section's facts, derived from the admin's data. No
 * React and no I/O, so they are unit tested (tests/unit/laptops-page.test.ts).
 * Layout helpers that do not depend on the kind (name sizes, price label,
 * ratings, count-ups) are imported from the phone page's helpers.
 */

export interface FigureBubble {
  key: string;
  /** "14", "75", "1.2": formatted like the rest of the page. */
  figure: string;
  /** Set small after the figure: '"', "Wh", "kg", "GB". */
  unit: string;
  /** "display", "battery", "weight", "RAM". */
  label: string;
  /** Drawn larger and first. */
  primary: boolean;
}

/**
 * The hero's figures, in place of a phone's camera bubbles: screen size,
 * battery capacity, weight and the largest RAM sold, whichever the admin
 * entered (ADR-021). The screen comes first because it is the number people
 * shop by.
 */
export function figureBubbles(specs: LaptopSpecs, variants: readonly LaptopVariant[]): FigureBubble[] {
  const bubbles: FigureBubble[] = [];
  const size = specs.display?.sizeInches;
  if (size) bubbles.push({ key: 'display', figure: formatMeasure(size), unit: '"', label: 'display', primary: false });
  const wh = specs.battery?.capacityWh;
  if (wh) bubbles.push({ key: 'battery', figure: formatNumber(wh), unit: 'Wh', label: 'battery', primary: false });
  const kg = specs.build?.weightKg;
  if (kg) bubbles.push({ key: 'weight', figure: formatMeasure(kg), unit: 'kg', label: 'weight', primary: false });
  const rams = variants.map((v) => v.ramGb).filter((n) => n > 0);
  if (rams.length > 0) {
    const most = Math.max(...rams);
    bubbles.push({
      key: 'ram',
      figure: formatNumber(most),
      unit: 'GB',
      label: rams.length > 1 ? 'RAM, up to' : 'RAM',
      primary: false,
    });
  }
  if (bubbles[0]) bubbles[0].primary = true;
  return bubbles;
}

/** Build facts (dimensions, weight, materials, form factor, durability and the admin's own build rows), worded as in the spec table. */
export function laptopDesignFacts(specs: LaptopSpecs): SpecRow[] {
  return (
    buildLaptopSpecTable({ specs, variants: [], colors: [], launchDate: null }).find((group) => group.id === 'build')
      ?.rows ?? []
  );
}

export interface PortRow {
  label: string;
  value: string;
}

/** The ports the admin listed, in the order they sit on the spec sheet; the headphone jack as a yes/no row. */
export function portRows(specs: LaptopSpecs): PortRow[] {
  const p = specs.ports ?? {};
  const rows: PortRow[] = [];
  const add = (label: string, value: string | undefined): void => {
    if (value?.trim()) rows.push({ label, value: value.trim() });
  };
  add('USB-C', p.usbC);
  add('USB-A', p.usbA);
  add('HDMI', p.hdmi);
  add('Card reader', p.cardReader);
  add('Ethernet', p.ethernet);
  if (p.headphoneJack !== undefined) rows.push({ label: '3.5 mm jack', value: p.headphoneJack ? 'Yes' : 'No' });
  add('Other', p.other);
  return rows;
}
