import { PalettePicker, PhotoField } from '@/app/(admin)/dashboard/phones/LookFields';
import { TextField } from '@/app/(admin)/dashboard/phones/form-fields';
import LaptopIllustration from '@/components/LaptopIllustration';
import { DEFAULT_BODY_HEX, laptopAutoHeadline, laptopName } from '@/lib/laptops/format';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import { previewLaptopSpecs, type LaptopDraftProps } from './form-model';

/** Photo, poster colours and the band headline (ADR-021): the phone form's fields with a drawn laptop. */
export default function LookFields({ draft, update, errors }: LaptopDraftProps): React.JSX.Element {
  const specs = previewLaptopSpecs(draft);
  const suggestedHeadline = laptopAutoHeadline(specs);
  const name = laptopName(draft.brand, draft.model);
  const colorHex = draft.colors.find((color) => color.name.trim() !== '')?.hex ?? DEFAULT_BODY_HEX;

  return (
    <>
      <PhotoField draft={draft} update={update} errors={errors} noun="laptop" />

      <PalettePicker
        value={draft.palette}
        onChange={(palette) => update((d) => ({ ...d, palette }))}
        name={name}
        headline={draft.headline.trim() || suggestedHeadline || ''}
        illustration={() => (
          <LaptopIllustration className="absolute right-1 bottom-1 h-auto w-[58%]" colorHex={colorHex} />
        )}
        error={errors.palette}
      />

      <TextField
        path="headline"
        label="Band headline"
        value={draft.headline}
        onChange={(headline) => update((d) => ({ ...d, headline }))}
        maxLength={LAPTOP_LIMITS.headline}
        placeholder={suggestedHeadline ?? 'e.g. RTX 4060 graphics'}
        hint={
          suggestedHeadline
            ? `The short line on the diagonal band. Leave it empty to use “${suggestedHeadline}”, picked from the specs.`
            : 'The short line on the diagonal band. Leave it empty to pick one from the specs once they are filled.'
        }
        error={errors.headline}
      />
    </>
  );
}
