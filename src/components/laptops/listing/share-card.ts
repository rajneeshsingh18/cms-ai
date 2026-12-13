import { BAND_FALLBACK, cardText, modelTitle, type ShareCard } from '@/components/phones/listing/share-card';
import { DEFAULT_BODY_HEX, laptopAutoHeadline } from '@/lib/laptops/format';
import type { LaptopDetail } from '@/lib/laptops/types';
import { getPalette } from '@/lib/phones/palettes';

/**
 * The 1200×630 share card of a laptop page (src/app/(public)/laptops/[slug]/opengraph-image.tsx):
 * the phone card's layout (src/components/phones/listing/share-card.ts) with a
 * drawn laptop on the right and the laptop's own headline (ADR-021).
 */

export { SHARE_CARD_SIZE, shareCardElement } from '@/components/phones/listing/share-card';

type CardLaptop = Pick<
  LaptopDetail,
  'brand' | 'model' | 'palette' | 'keyLine' | 'headline' | 'specs' | 'priceFrom' | 'score' | 'colorHex'
>;

export function laptopShareCard(laptop: CardLaptop): ShareCard {
  return {
    device: 'laptop',
    colors: getPalette(laptop.palette).light,
    eyebrow: cardText(laptop.brand),
    title: modelTitle(cardText(laptop.brand), cardText(laptop.model)),
    keyLine: cardText(laptop.keyLine),
    band: cardText(laptop.headline ?? '') || cardText(laptopAutoHeadline(laptop.specs) ?? '') || BAND_FALLBACK,
    priceFrom: laptop.priceFrom !== null && laptop.priceFrom > 0 ? laptop.priceFrom : null,
    score: laptop.score,
    bodyHex: laptop.colorHex || DEFAULT_BODY_HEX,
    lensCount: 0,
  };
}
