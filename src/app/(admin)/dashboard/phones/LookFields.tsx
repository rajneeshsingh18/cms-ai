import { Check, ImageOff } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import PhoneIllustration from '@/components/PhoneIllustration';
import { DEFAULT_BODY_HEX, autoHeadline, phoneName } from '@/lib/phones/format';
import { PALETTE_KEYS, POSTER_PALETTES, paletteStyle, type PaletteKey } from '@/lib/phones/palettes';
import { PHONE_LIMITS } from '@/lib/phones/types';
import { uploadImageAction } from '../../posts/actions';
import { FieldError, FieldGroup, TextField, hintClass, inputClass, labelClass, secondaryButton } from './form-fields';
import { fieldId, previewLensCount, previewSpecs, type DraftProps, type FieldErrors } from './form-model';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Photo, poster colours and the band headline. */
export default function LookFields({ draft, update, errors }: DraftProps): React.JSX.Element {
  const specs = previewSpecs(draft);
  const suggestedHeadline = autoHeadline(specs);
  const name = phoneName(draft.brand, draft.model);
  const colorHex = draft.colors.find((color) => color.name.trim() !== '')?.hex ?? DEFAULT_BODY_HEX;

  return (
    <>
      <PhotoField draft={draft} update={update} errors={errors} />

      <PalettePicker
        value={draft.palette}
        onChange={(palette) => update((d) => ({ ...d, palette }))}
        name={name}
        headline={draft.headline.trim() || suggestedHeadline || ''}
        illustration={(className) => (
          <PhoneIllustration className={className} colorHex={colorHex} lensCount={previewLensCount(draft)} />
        )}
        error={errors.palette}
      />

      <TextField
        path="headline"
        label="Band headline"
        value={draft.headline}
        onChange={(headline) => update((d) => ({ ...d, headline }))}
        maxLength={PHONE_LIMITS.headline}
        placeholder={suggestedHeadline ?? 'e.g. 200MP camera'}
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

/** Only a complete https:// address is previewed (half-typed or other addresses show a note instead). */
const PREVIEWABLE = /^https:\/\/[^\s/?#]+\.[^\s]+$/i;

/** The fields PhotoField edits; any kind's draft has them. */
export interface PhotoDraft {
  imageUrl: string;
  imageAlt: string;
}

/** Upload, address and alt text of the device photo. Shared by every kind's form (ADR-021). */
export function PhotoField<D extends PhotoDraft>({
  draft,
  update,
  errors,
  noun = 'phone',
}: {
  draft: D;
  update: (change: (draft: D) => D) => void;
  errors: FieldErrors;
  /** "phone" or "laptop", for the wording. */
  noun?: string;
}): React.JSX.Element {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadId = fieldId('photoUpload');
  const imageUrl = draft.imageUrl.trim();

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Reset, so picking the same file again after an error retries.
    input.value = '';
    if (!file || uploading) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setUploadError('Choose a JPEG, PNG, WebP, AVIF or GIF image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Choose an image under 5 MB.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const result = await uploadImageAction(formData);
      if (result.error || !result.imageUrl) {
        setUploadError(result.error ?? 'The upload failed. Try again.');
        return;
      }
      const imageUrl = result.imageUrl;
      update((d) => ({ ...d, imageUrl }));
      toast.success('Photo uploaded. Add a short description below.');
    } catch {
      setUploadError('The upload failed. Check your connection and try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <FieldGroup legend="Photo">
      {imageUrl ? (
        <div className="flex flex-wrap items-end gap-4">
          {PREVIEWABLE.test(imageUrl) ? (
            <div className="relative size-40 overflow-hidden rounded-md border-2 border-foreground bg-amber-50">
              <Image
                src={imageUrl}
                alt={draft.imageAlt.trim() || `The ${noun} photo`}
                fill
                sizes="160px"
                className="object-contain"
              />
            </div>
          ) : (
            <p className={hintClass}>No preview: the photo address must be a full link starting with https://.</p>
          )}
          <button
            type="button"
            onClick={() => {
              update((d) => ({ ...d, imageUrl: '' }));
              requestAnimationFrame(() => document.getElementById(uploadId)?.focus());
            }}
            className={secondaryButton}
          >
            <ImageOff className="size-4" aria-hidden="true" />
            Remove photo
          </button>
        </div>
      ) : (
        <p className={hintClass}>
          No photo yet. Without one, the page shows a drawn {noun} in the first colour you add, which is fine.
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor={uploadId} className={labelClass}>
          {draft.imageUrl ? 'Replace the photo' : 'Upload a photo'}
        </label>
        <input
          id={uploadId}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          onChange={onFile}
          aria-describedby={`${uploadId}-hint ${uploadId}-status${uploadError ? ` ${uploadId}-error` : ''}`}
          aria-invalid={uploadError ? true : undefined}
          className={`${inputClass} file:mr-3 file:min-h-8 file:cursor-pointer file:rounded file:border-2 file:border-foreground file:bg-amber-100 file:px-3 file:font-mono file:text-sm file:font-semibold`}
        />
        <p id={`${uploadId}-hint`} className={hintClass}>
          JPEG, PNG, WebP, AVIF or GIF up to 5 MB. Use a photo you are allowed to publish, ideally on a plain
          background.
        </p>
        <p id={`${uploadId}-status`} role="status" className="font-mono text-sm font-semibold">
          {uploading ? 'Uploading the photo…' : ''}
        </p>
        <FieldError id={uploadId} message={uploadError ?? undefined} />
      </div>

      <TextField
        path="imageUrl"
        label="Photo address"
        type="url"
        inputMode="url"
        value={draft.imageUrl}
        onChange={(imageUrl) => update((d) => ({ ...d, imageUrl }))}
        placeholder="https://…"
        hint="Filled in by the upload. You can also paste an https:// link to an image instead."
        error={errors.imageUrl}
      />

      {imageUrl !== '' ? (
        <TextField
          path="imageAlt"
          label="Photo description (alt text)"
          value={draft.imageAlt}
          onChange={(imageAlt) => update((d) => ({ ...d, imageAlt }))}
          maxLength={PHONE_LIMITS.imageAlt}
          placeholder="e.g. Galaxy S23 Ultra in green, seen from the back"
          hint="What the photo shows, for people who cannot see it."
          error={errors.imageAlt}
        />
      ) : null}
    </FieldGroup>
  );
}

interface PalettePickerProps {
  value: PaletteKey;
  onChange: (key: PaletteKey) => void;
  name: string;
  headline: string;
  /** The drawn device for the thumbnails, given the classes that place it in the mini poster. */
  illustration: (className: string) => React.ReactNode;
  error?: string;
}

/** Radio cards, each a small poster in that scheme with this device's name and headline. Shared by every kind. */
export function PalettePicker({
  value,
  onChange,
  name,
  headline,
  illustration,
  error,
}: PalettePickerProps): React.JSX.Element {
  const id = fieldId('palette');
  return (
    <fieldset
      id={id}
      tabIndex={-1}
      aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
      className="min-w-0 space-y-3 rounded-md border-2 border-foreground/25 p-4"
    >
      <legend className="px-1 font-serif text-lg font-bold">Poster colours</legend>
      <p id={`${id}-hint`} className={hintClass}>
        The page&rsquo;s paper, band and accent colours. Every scheme has readable contrast in light and dark mode.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {PALETTE_KEYS.map((key) => {
          const checked = key === value;
          return (
            <label
              key={key}
              className={`block cursor-pointer rounded-md border-2 p-2 transition-colors motion-reduce:transition-none has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground ${
                checked
                  ? 'border-foreground bg-amber-100 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                  : 'border-foreground/30 bg-white hover:border-foreground/70'
              }`}
            >
              <input
                type="radio"
                name="palette"
                value={key}
                checked={checked}
                onChange={() => onChange(key)}
                className="sr-only"
              />
              <MiniPoster paletteKey={key} name={name} headline={headline} illustration={illustration} />
              <span className="mt-2 flex min-h-6 items-center justify-between gap-2 font-mono text-sm font-semibold">
                {POSTER_PALETTES[key].label}
                {checked ? (
                  <span className="inline-flex items-center gap-1 text-xs" aria-hidden="true">
                    <Check className="size-4" />
                    Chosen
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      <FieldError id={id} message={error} />
    </fieldset>
  );
}

interface MiniPosterProps {
  paletteKey: PaletteKey;
  name: string;
  headline: string;
  illustration: (className: string) => React.ReactNode;
}

/** A thumbnail of the hero poster in one scheme (decorative: the radio's label names the scheme). */
function MiniPoster({ paletteKey, name, headline, illustration }: MiniPosterProps): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="poster relative block aspect-[4/3] overflow-hidden rounded-sm bg-poster-paper"
      style={paletteStyle(paletteKey)}
    >
      <span className="absolute top-2 right-12 left-2 line-clamp-2 font-condensed text-sm leading-none font-extrabold tracking-tight text-poster-ink uppercase">
        {name || 'Device name'}
      </span>
      <span className="absolute top-[56%] -right-4 -left-4 -rotate-6 truncate bg-poster-band px-6 py-0.5 text-center font-condensed text-[0.65rem] font-bold tracking-tight text-poster-band-ink uppercase">
        {headline || 'Headline'}
      </span>
      <span className="absolute bottom-2 left-2 size-4 rounded-full bg-poster-bubble ring-2 ring-poster-accent" />
      {illustration('absolute right-2 bottom-1 h-[72%] w-auto')}
    </span>
  );
}
