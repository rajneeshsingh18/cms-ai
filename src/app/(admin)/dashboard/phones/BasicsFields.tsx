import { PHONE_LIMITS } from '@/lib/phones/types';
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
} from './form-fields';
import { autoSlug, effectiveSlug, fieldId, tidySlug, type DraftProps } from './form-model';

interface BasicsFieldsProps extends DraftProps {
  /** The phone's saved slug and status, to warn before a published URL changes. */
  savedSlug: string | null;
  savedPublished: boolean;
  /** "example.com", for the address preview. */
  siteHost: string;
}

/** Brand, model, URL, tagline, launch date and visibility. */
export default function BasicsFields({
  draft,
  update,
  errors,
  savedSlug,
  savedPublished,
  siteHost,
}: BasicsFieldsProps): React.JSX.Element {
  const suggested = autoSlug(draft);
  const slug = effectiveSlug(draft);
  const shownSlug = slug || suggested;
  const slugId = fieldId('slug');
  const movesPublishedUrl = savedPublished && savedSlug !== null && shownSlug !== '' && shownSlug !== savedSlug;
  // A name with no Latin letters or digits has no automatic slug.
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
          maxLength={PHONE_LIMITS.brand}
          placeholder="e.g. Samsung"
          error={errors.brand}
        />
        <TextField
          path="model"
          label="Model"
          required
          value={draft.model}
          onChange={(model) => update((d) => ({ ...d, model }))}
          maxLength={PHONE_LIMITS.model}
          placeholder="e.g. Galaxy S23 Ultra"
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
            maxLength={PHONE_LIMITS.slug}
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
              onClick={() => update((d) => ({ ...d, slug: autoSlug(d), slugEdited: savedSlug !== null }))}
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
            {siteHost}/phones/{shownSlug || '…'}
          </span>
          {needsTypedSlug ? (
            <span className="mt-1 block font-semibold text-amber-900">
              The name has no letters or numbers a web address can use. Type a slug, for example the name in English.
            </span>
          ) : null}
          {movesPublishedUrl ? (
            <span className="mt-1 block font-semibold text-amber-900">
              This phone is published at /phones/{savedSlug}. After you save, that old address redirects to the new one.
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
        maxLength={PHONE_LIMITS.tagline}
        placeholder="e.g. The zoom camera to beat"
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
          hint="The page stays public but asks Google not to list it. Leave this off for normal phones."
          error={errors.noindex}
        />
      </FieldGroup>
    </>
  );
}
