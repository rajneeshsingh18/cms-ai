import { TextAreaField, TextField } from '@/app/(admin)/dashboard/phones/form-fields';
import { laptopDescription, laptopName, laptopTitle } from '@/lib/laptops/format';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import { siteConfig } from '@/lib/site';
import {
  laptopAutoSlug,
  laptopEffectiveSlug,
  previewLaptopPriceFrom,
  previewLaptopScore,
  previewLaptopSpecs,
  type LaptopDraftProps,
} from './form-model';

/** Search results show roughly this many characters of a title and a description. */
const TITLE_SHOWN = 60;
const DESCRIPTION_SHOWN = 155;

const TITLE_SUFFIX = ` | ${siteConfig.name}`;

/** A real YYYY-MM-DD from a date input, as the ISO string the format helpers expect. */
function isoDay(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Meta title and description, with a live search-result preview, and the share image (ADR-021). */
export default function SeoFields({
  draft,
  update,
  errors,
  siteHost,
}: LaptopDraftProps & { siteHost: string }): React.JSX.Element {
  const name = laptopName(draft.brand, draft.model) || 'Laptop name';
  const priceFrom = previewLaptopPriceFrom(draft);
  const autoTitle = laptopTitle({ name, priceFrom, priceUpdatedAt: isoDay(draft.priceUpdatedAt) });
  const title = laptopTitle({
    name,
    priceFrom,
    priceUpdatedAt: isoDay(draft.priceUpdatedAt),
    metaTitle: draft.metaTitle,
  });
  const autoDescription = laptopDescription({
    name,
    specs: previewLaptopSpecs(draft),
    priceFrom,
    score: previewLaptopScore(draft),
  });
  const description = draft.metaDescription.trim() ? draft.metaDescription.trim() : autoDescription;
  const slug = laptopEffectiveSlug(draft) || laptopAutoSlug(draft) || 'laptop';
  const fullTitle = `${title}${TITLE_SUFFIX}`;

  return (
    <>
      <p className="font-mono text-sm text-foreground/80">
        Optional. The title and description are written from the specs automatically; fill these only to override them.
      </p>

      <TextField
        path="metaTitle"
        label="SEO title"
        value={draft.metaTitle}
        onChange={(metaTitle) => update((d) => ({ ...d, metaTitle }))}
        maxLength={LAPTOP_LIMITS.metaTitle}
        placeholder={autoTitle}
        hint={`Leave empty to use “${autoTitle}”. The site name is added after the title.`}
        counter={{ recommended: TITLE_SHOWN - TITLE_SUFFIX.length, max: LAPTOP_LIMITS.metaTitle }}
        error={errors.metaTitle}
      />

      <TextAreaField
        path="metaDescription"
        label="Meta description"
        value={draft.metaDescription}
        onChange={(metaDescription) => update((d) => ({ ...d, metaDescription }))}
        maxLength={LAPTOP_LIMITS.metaDescription}
        rows={3}
        placeholder={autoDescription}
        hint="Leave empty to use the generated description shown in the preview."
        counter={{ recommended: DESCRIPTION_SHOWN, max: LAPTOP_LIMITS.metaDescription }}
        error={errors.metaDescription}
      />

      <figure className="rounded-md border-2 border-foreground/25 bg-white p-4">
        <figcaption className="font-mono text-xs font-bold tracking-wide text-foreground/75 uppercase">
          Search result preview (approximate)
        </figcaption>
        <div className="mt-3 max-w-xl">
          <p className="truncate text-sm text-stone-700">
            {siteHost} › laptops › {slug}
          </p>
          <p className="mt-1 text-lg leading-snug text-blue-800">
            {fullTitle.length > TITLE_SHOWN + 5 ? `${fullTitle.slice(0, TITLE_SHOWN).trimEnd()}…` : fullTitle}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-stone-700">
            {description.length > DESCRIPTION_SHOWN + 5
              ? `${description.slice(0, DESCRIPTION_SHOWN).trimEnd()}…`
              : description}
          </p>
        </div>
        {draft.noindex ? (
          <p className="mt-3 font-mono text-sm font-semibold text-amber-900">
            “Hide from search engines” is on (in Basics), so this page will not appear in search results.
          </p>
        ) : null}
      </figure>

      <TextField
        path="ogImageUrl"
        label="Share image address"
        type="url"
        inputMode="url"
        value={draft.ogImageUrl}
        onChange={(ogImageUrl) => update((d) => ({ ...d, ogImageUrl }))}
        placeholder="https://…"
        hint={
          <>
            Leave empty: a share image with the laptop&rsquo;s name, headline and key specs is generated automatically
            for WhatsApp, X and other apps. Paste an https:// image of 1200 × 630 pixels only to replace it.
          </>
        }
        error={errors.ogImageUrl}
      />
    </>
  );
}
