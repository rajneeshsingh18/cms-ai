import type { Editor } from '@tiptap/react';
import { Plus, Trash2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import { memo, useCallback, useEffect, useState } from 'react';
import { formatScore, scoreLabel } from '@/lib/phones/format';
import { PHONE_LIMITS, SUB_SCORE_KEYS, SUB_SCORE_LABELS } from '@/lib/phones/types';
import {
  FieldError,
  FieldGroup,
  TextAreaField,
  TextField,
  focusSoon,
  hintClass,
  iconButton,
  inputClass,
  labelClass,
  secondaryButton,
} from './form-fields';
import {
  LIST_LIMITS,
  blankLine,
  fieldId,
  nextRowKey,
  patchRow,
  previewScore,
  removeRow,
  updateList,
  type DraftProps,
  type LineRow,
} from './form-model';

// Tiptap and ProseMirror are about 100 KB: load them only when this section is opened.
const TiptapEditor = dynamic(() => import('@/components/TiptapEditor'), {
  ssr: false,
  loading: () => <p className="font-mono text-sm">Loading the editor…</p>,
});

const REVIEW_ID = fieldId('reviewHtml');

interface ReviewEditorProps {
  initialHtml: string;
  onChange: (html: string) => void;
  /** ids for aria-describedby on the editable area (hint, error). */
  describedBy: string;
  invalid: boolean;
}

/**
 * The shared TiptapEditor, renamed for this form. Its editable area has a
 * built-in "Post content" label; here it gets this field's id (the error
 * summary focuses it) and is labelled by the visible "Full review" label.
 * ProseMirror only rewrites attributes it manages, so these stay put.
 * Memoised with stable props so typing elsewhere never re-renders the editor.
 */
const ReviewEditor = memo(function ReviewEditor({
  initialHtml,
  onChange,
  describedBy,
  invalid,
}: ReviewEditorProps): React.JSX.Element {
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    // isDestroyed is also true before the editor is mounted, when editor.view would throw.
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom;
    dom.id = REVIEW_ID;
    dom.setAttribute('aria-labelledby', `${REVIEW_ID}-label`);
    dom.setAttribute('aria-describedby', describedBy);
    if (invalid) dom.setAttribute('aria-invalid', 'true');
    else dom.removeAttribute('aria-invalid');
  }, [editor, describedBy, invalid]);

  return <TiptapEditor defaultValue={initialHtml} onChange={onChange} onEditorInstance={setEditor} />;
});

function LinesEditor({
  list,
  legend,
  noun,
  rows,
  update,
  errors,
}: {
  list: 'pros' | 'cons';
  legend: string;
  noun: string;
  rows: readonly LineRow[];
  update: DraftProps['update'];
  errors: DraftProps['errors'];
}): React.JSX.Element {
  const addId = fieldId(list);
  const full = rows.length >= LIST_LIMITS[list];
  return (
    <FieldGroup legend={legend} className="h-full">
      {rows.length > 0 ? (
        <ol className="space-y-3">
          {rows.map((row, index) => {
            const path = `${list}.${row.key}`;
            const id = fieldId(path);
            const error = errors[path];
            return (
              <li key={row.key} className="space-y-1.5">
                <label htmlFor={id} className={labelClass}>
                  {noun} {index + 1}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={id}
                    type="text"
                    value={row.text}
                    onChange={(event) => {
                      const text = event.target.value;
                      update((d) => updateList(d, list, (lines) => patchRow(lines, row.key, { text })));
                    }}
                    maxLength={PHONE_LIMITS.listItem}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      update((d) => updateList(d, list, (lines) => removeRow(lines, row.key)));
                      focusSoon(addId);
                    }}
                    className={iconButton}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span className="sr-only">
                      Remove {noun.toLowerCase()} {index + 1}
                    </span>
                  </button>
                </div>
                <FieldError id={id} message={error} />
              </li>
            );
          })}
        </ol>
      ) : null}
      <button
        id={addId}
        type="button"
        disabled={full}
        onClick={() => {
          const key = nextRowKey();
          update((d) => updateList(d, list, (lines) => [...lines, blankLine(key)]));
          focusSoon(fieldId(`${list}.${key}`));
        }}
        aria-describedby={errors[list] ? `${addId}-error` : undefined}
        className={secondaryButton}
      >
        <Plus className="size-4" aria-hidden="true" />
        Add a {noun.toLowerCase()}
      </button>
      {full ? <p className={hintClass}>That is the maximum of {LIST_LIMITS[list]}.</p> : null}
      <FieldError id={addId} message={errors[list]} />
    </FieldGroup>
  );
}

/** The editor's verdict: score, sub-scores, verdict, pros and cons, the full review and its author. */
export default function ReviewFields({ draft, update, errors }: DraftProps): React.JSX.Element {
  // The editor reads its starting content once; later changes flow out through onChange.
  const [initialHtml] = useState(draft.reviewHtml);
  const onReviewChange = useCallback((reviewHtml: string) => update((d) => ({ ...d, reviewHtml })), [update]);
  const score = previewScore(draft);
  const reviewError = errors.reviewHtml;

  return (
    <>
      <p className="font-mono text-sm text-foreground/80">
        Optional. Fill this in once you have used the phone; the page only shows a score and verdict when you give one.
      </p>

      <FieldGroup legend="Score">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-start">
          <TextField
            path="score"
            label="Overall score (1–10)"
            value={draft.score}
            onChange={(value) => update((d) => ({ ...d, score: value }))}
            inputMode="decimal"
            maxLength={4}
            placeholder="e.g. 8.7"
            hint={score !== null ? `Shown as ${formatScore(score)}: ${scoreLabel(score)}.` : 'One decimal place.'}
            error={errors.score}
          />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {SUB_SCORE_KEYS.map((key) => (
            <TextField
              key={key}
              path={`subScores.${key}`}
              label={`${SUB_SCORE_LABELS[key]} (1–10)`}
              value={draft.subScores[key]}
              onChange={(value) => update((d) => ({ ...d, subScores: { ...d.subScores, [key]: value } }))}
              inputMode="decimal"
              maxLength={4}
              error={errors[`subScores.${key}`]}
            />
          ))}
        </div>
      </FieldGroup>

      <TextAreaField
        path="verdict"
        label="Verdict"
        value={draft.verdict}
        onChange={(verdict) => update((d) => ({ ...d, verdict }))}
        maxLength={PHONE_LIMITS.verdict}
        rows={3}
        placeholder="Two or three sentences: who should buy it, and why."
        counter={{ max: PHONE_LIMITS.verdict }}
        error={errors.verdict}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <LinesEditor list="pros" legend="Pros" noun="Pro" rows={draft.pros} update={update} errors={errors} />
        <LinesEditor list="cons" legend="Cons" noun="Con" rows={draft.cons} update={update} errors={errors} />
      </div>

      <div className="space-y-1.5">
        <p id={`${REVIEW_ID}-label`} className={labelClass}>
          Full review
        </p>
        <p id={`${REVIEW_ID}-hint`} className={hintClass}>
          Optional long-form review, shown below the specs. Headings, lists and links are kept; scripts and styles are
          removed when you save.
        </p>
        <ReviewEditor
          initialHtml={initialHtml}
          onChange={onReviewChange}
          describedBy={`${REVIEW_ID}-hint${reviewError ? ` ${REVIEW_ID}-error` : ''}`}
          invalid={Boolean(reviewError)}
        />
        <FieldError id={REVIEW_ID} message={reviewError} />
      </div>

      <TextField
        path="reviewer"
        label="Reviewer"
        value={draft.reviewer}
        onChange={(reviewer) => update((d) => ({ ...d, reviewer }))}
        maxLength={PHONE_LIMITS.reviewer}
        placeholder="e.g. Priya Sharma"
        hint="The person who tested the phone. Shown with the score."
        error={errors.reviewer}
        className="sm:max-w-md"
      />
    </>
  );
}
