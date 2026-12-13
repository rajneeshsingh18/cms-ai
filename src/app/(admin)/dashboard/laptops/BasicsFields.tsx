import {
  CheckboxField,
  FieldError,
  FieldGroup,
  TextField,
  describedBy,
  hintClass,
  inputClass,
  labelClass,
  secondaryButton,
} from '@/app/(admin)/dashboard/phones/form-fields';
import { LAPTOP_LIMITS } from '@/lib/laptops/types';
import { fieldId, laptopAutoSlug, laptopEffectiveSlug, tidySlug, type LaptopDraftProps } from './form-model';

interface BasicsFieldsProps extends LaptopDraftProps {
  /** The laptop's saved slug and status, to warn before a published URL changes. */
  savedSlug: string | null;
  savedPublished: boolean;
  /** "example.com", for the address preview. */
  siteHost: string;
}

/** Brand, model, URL, tagline, launch date and visibility (ADR-021; the phone form's twin). */
export default function BasicsFields({
  draft,
  update,
  errors,
  savedSlug,
  savedPublished,
  siteHost,
}: BasicsFieldsProps): React.JSX.Element {
  const suggested = laptopAutoSlug(draft);
  const slug = laptopEffectiveSlug(draft);
  const shownSlug = slug || suggested;
  const slugId = fieldId('slug');
  const movesPublishedUrl = savedPublished && savedSlug !== null && shownSlug !== '' && shownSlug !== savedSlug;
  const needsTypedSlug =
    !draft.slugEdited && suggested === '' && (draft.brand.trim() !== '' || draft.model.trim() !== '');

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          path="brand"
          label="Brand"
          required
          value={draft.brand}
          onChange={(brand) => update((d) => ({ ...d, brand }))}
          maxLength={LAPTOP_LIMITS.brand}
          placeholder="e.g. Dell"
          error={errors.brand}
        />
        <TextField
          path="model"
          label="Model"
          required
          value={draft.model}
          onChange={(model) => update((d) => ({ ...d, model }))}
          maxLength={LAPTOP_LIMITS.model}
          placeholder="e.g. XPS 13 9345"
          hint="Without the brand name."
          error={errors.model}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={slugId} className={labelClass}>
          URL slug
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={slugId}
            name="slug"
            type="text"
            value={draft.slugEdited ? draft.slug : suggested}
            onChange={(event) => update((d) => ({ ...d, slug: event.target.value, slugEdited: true }))}
            onBlur={() => update((d) => (d.slugEdited ? { ...d, slug: tidySlug(d.slug) } : d))}
            maxLength={LAPTOP_LIMITS.slug}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={errors.slug ? true : undefined}
            aria-describedby={describedBy(slugId, true, Boolean(errors.slug))}
            className={`${inputClass} min-w-0 flex-[1_1_16rem]`}
          />
          {draft.slugEdited && suggested !== '' && suggested !== slug ? (
            <button
              type="button"
              onClick={() => update((d) => ({ ...d, slug: laptopAutoSlug(d), slugEdited: savedSlug !== null }))}
              className={secondaryButton}
            >
              Use suggested: {suggested}
            </button>
          ) : null}
        </div>
        <p id={`${slugId}-hint`} className={hintClass}>
          Used in the page&rsquo;s web address
          {draft.slugEdited ? '' : ', and follows the brand and model until you edit it'}:{' '}
          <span className="font-semibold break-all text-foreground">
            {siteHost}/laptops/{shownSlug || '…'}
          </span>
          {needsTypedSlug ? (
            <span className="mt-1 block font-semibold text-amber-900">
              The name has no letters or numbers a web address can use. Type a slug, for example the name in English.
            </span>
          ) : null}
          {movesPublishedUrl ? (
            <span className="mt-1 block font-semibold text-amber-900">
              This laptop is published at /laptops/{savedSlug}. After you save, that old address redirects to the new
              one.
            </span>
          ) : null}
        </p>
        <FieldError id={slugId} message={errors.slug} />
      </div>

      <TextField
        path="tagline"
        label="Tagline"
        value={draft.tagline}
        onChange={(tagline) => update((d) => ({ ...d, tagline }))}
        maxLength={LAPTOP_LIMITS.tagline}
        placeholder="e.g. The thin-and-light that lasts all day"
        hint="One line under the name on the page. Optional."
        error={errors.tagline}
      />

      <TextField
        path="launchDate"
        label="Launch date"
        type="date"
        value={draft.launchDate}
        onChange={(launchDate) => update((d) => ({ ...d, launchDate }))}
        hint="The day it went on sale or was announced. Optional."
        error={errors.launchDate}
        className="sm:max-w-xs"
      />

      <FieldGroup legend="Visibility">
        <CheckboxField
          path="published"
          label="Published"
          checked={draft.published}
          onChange={(published) => update((d) => ({ ...d, published }))}
          hint={
            draft.published
              ? 'Readers can see the page once you save.'
              : 'Only admins can see it. When it is ready, press Publish at the bottom.'
          }
          error={errors.published}
        />
        <CheckboxField
          path="noindex"
          label="Hide from search engines"
          checked={draft.noindex}
          onChange={(noindex) => update((d) => ({ ...d, noindex }))}
          hint="The page stays public but asks Google not to list it. Leave this off for normal laptops."
          error={errors.noindex}
        />
      </FieldGroup>
    </>
  );
}
