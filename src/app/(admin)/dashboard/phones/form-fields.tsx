import { AlertCircle, ChevronDown, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { fieldId } from './form-model';

/**
 * Small, accessible building blocks for the phone form. Every field has a
 * visible label, its hint and error are linked with aria-describedby, and
 * errors set aria-invalid and say what to do (colour is never the only cue).
 * Ids come from the field path (see fieldId), which is also what the error
 * summary links to.
 */

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground';

export const inputClass = `block w-full min-h-11 rounded-md border-2 border-foreground/70 bg-white px-3 py-2 font-mono text-base text-foreground placeholder:text-stone-500 aria-invalid:border-red-700 aria-invalid:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10 md:text-sm ${focusRing}`;

const buttonBase = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 px-4 font-mono text-sm font-semibold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
const pressable = 'enabled:hover:translate-x-0.5 enabled:hover:translate-y-0.5 enabled:hover:shadow-none';
const pressableLink = 'hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none';

export const primaryButton = `${buttonBase} ${pressable} border-foreground bg-foreground text-amber-50`;
export const secondaryButton = `${buttonBase} ${pressable} border-foreground bg-amber-100 text-foreground enabled:hover:bg-amber-200`;
export const primaryLink = `${buttonBase} ${pressableLink} border-foreground bg-foreground text-amber-50`;
export const secondaryLink = `${buttonBase} ${pressableLink} border-foreground bg-amber-100 text-foreground hover:bg-amber-200`;
export const iconButton = `inline-flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-foreground/70 bg-white text-foreground transition-colors enabled:hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${focusRing}`;

export const labelClass = 'block font-mono text-sm font-semibold text-foreground';
export const hintClass = 'font-mono text-xs leading-relaxed text-foreground/75';

/** Focuses an element once React has rendered it (a new list row, a reopened section). */
export function focusSoon(id: string): void {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/** aria-describedby for a field with an optional hint and error. */
export function describedBy(id: string, hint: boolean, error: boolean): string | undefined {
  return [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
}

export function FieldError({ id, message }: { id: string; message?: string }): React.JSX.Element | null {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className="flex items-start gap-1.5 font-mono text-sm font-semibold text-red-800">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="sr-only">Error: </span>
        {message}
      </span>
    </p>
  );
}

function RequiredTag(): React.JSX.Element {
  return <span className="ml-1.5 font-normal text-foreground/75">(required)</span>;
}

interface TextFieldProps {
  path: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
  /** "decimal" for numbers: a numeric keyboard on phones, while commas and decimals still work. */
  inputMode?: 'text' | 'decimal' | 'numeric' | 'url';
  type?: 'text' | 'url' | 'date';
  autoComplete?: string;
  className?: string;
  /** Shows "12 / 60" under the field. */
  counter?: { recommended?: number; max: number };
  inputClassName?: string;
  onBlur?: () => void;
}

export function TextField({
  path,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  maxLength,
  placeholder,
  inputMode,
  type = 'text',
  autoComplete = 'off',
  className = '',
  counter,
  inputClassName = '',
  onBlur,
}: TextFieldProps): React.JSX.Element {
  const id = fieldId(path);
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {required ? <RequiredTag /> : null}
      </label>
      <input
        id={id}
        name={path}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        spellCheck={inputMode === 'decimal' || inputMode === 'numeric' || type === 'url' ? false : undefined}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint || counter), Boolean(error))}
        className={`${inputClass} ${inputClassName}`}
      />
      {hint || counter ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
          {counter ? <Counter value={value} {...counter} /> : null}
        </p>
      ) : null}
      <FieldError id={id} message={error} />
    </div>
  );
}

/** Character count with the recommended length, e.g. "48 / 60 characters". Not live: read with the hint. */
function Counter({ value, recommended, max }: { value: string; recommended?: number; max: number }): React.JSX.Element {
  const length = value.trim().length;
  const over = recommended !== undefined && length > recommended;
  return (
    <span className={`block tabular-nums ${over ? 'font-semibold text-amber-900' : ''}`}>
      {length} / {recommended ?? max} characters
      {over ? ' (longer than search results usually show)' : ''}
    </span>
  );
}

interface TextAreaFieldProps {
  path: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  maxLength: number;
  rows?: number;
  placeholder?: string;
  counter?: { recommended?: number; max: number };
  className?: string;
}

export function TextAreaField({
  path,
  label,
  value,
  onChange,
  error,
  hint,
  maxLength,
  rows = 4,
  placeholder,
  counter,
  className = '',
}: TextAreaFieldProps): React.JSX.Element {
  const id = fieldId(path);
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <textarea
        id={id}
        name={path}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        rows={rows}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint || counter), Boolean(error))}
        className={`${inputClass} resize-y leading-relaxed`}
      />
      {hint || counter ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
          {counter ? <Counter value={value} {...counter} /> : null}
        </p>
      ) : null}
      <FieldError id={id} message={error} />
    </div>
  );
}

interface SelectFieldProps<V extends string> {
  path: string;
  label: ReactNode;
  value: V | '';
  onChange: (value: V | '') => void;
  options: readonly { value: V; label: string }[];
  /** Text of the empty option; omit to have none. */
  emptyLabel?: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
}

export function SelectField<V extends string>({
  path,
  label,
  value,
  onChange,
  options,
  emptyLabel,
  error,
  hint,
  className = '',
}: SelectFieldProps<V>): React.JSX.Element {
  const id = fieldId(path);
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        id={id}
        name={path}
        value={value}
        onChange={(event) => onChange(event.target.value as V | '')}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint), Boolean(error))}
        className={inputClass}
      >
        {emptyLabel !== undefined ? <option value="">{emptyLabel}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      ) : null}
      <FieldError id={id} message={error} />
    </div>
  );
}

interface CheckboxFieldProps {
  path: string;
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: ReactNode;
  error?: string;
}

/** A native checkbox; the whole label row is the 44 px target. */
export function CheckboxField({ path, label, checked, onChange, hint, error }: CheckboxFieldProps): React.JSX.Element {
  const id = fieldId(path);
  return (
    <div className="space-y-1">
      <div className="flex items-start gap-3">
        <input
          id={id}
          name={path}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, Boolean(hint), Boolean(error))}
          className={`mt-3 size-5 shrink-0 accent-foreground ${focusRing}`}
        />
        <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center font-mono text-sm font-semibold">
          {label}
        </label>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className={`${hintClass} pl-8`}>
          {hint}
        </p>
      ) : null}
      <FieldError id={id} message={error} />
    </div>
  );
}

interface SectionProps {
  id: string;
  title: string;
  /** Short status on the collapsed card: "Required", "12 filled". */
  status?: ReactNode;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}

/**
 * A collapsible form section (native <details>, so it opens with Enter or
 * Space and its state is announced). The heading sits inside the summary,
 * which HTML allows, so headings still list the sections.
 */
export function Section({ id, title, status, open, onToggle, children }: SectionProps): React.JSX.Element {
  return (
    <details
      id={`section-${id}`}
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="group rounded-lg border-2 border-foreground bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"
    >
      <summary
        className={`flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 hover:bg-amber-50 md:px-6 [&::-webkit-details-marker]:hidden ${focusRing}`}
      >
        <h2 className="font-serif text-xl font-bold tracking-wide">{title}</h2>
        {status ? <span className="ml-auto text-right font-mono text-xs text-foreground/75">{status}</span> : null}
        <ChevronDown
          className={`size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none ${status ? '' : 'ml-auto'}`}
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-6 border-t-2 border-foreground px-4 py-5 md:px-6">{children}</div>
    </details>
  );
}

/** A titled group of related fields inside a section. */
export function FieldGroup({
  legend,
  children,
  description,
  className = '',
}: {
  legend: string;
  children: ReactNode;
  description?: ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <fieldset className={`min-w-0 space-y-4 rounded-md border-2 border-foreground/25 p-4 ${className}`}>
      <legend className="px-1 font-serif text-lg font-bold">{legend}</legend>
      {description ? <p className={hintClass}>{description}</p> : null}
      {children}
    </fieldset>
  );
}

interface ListEditorProps<T extends { key: string }> {
  /** Field path of the list, e.g. "variants"; the add button gets its id. */
  path: string;
  legend: string;
  description?: ReactNode;
  rows: readonly T[];
  max: number;
  /** "variant" → "Add a variant", "Remove variant 2". */
  noun: string;
  onAdd: () => void;
  onRemove: (key: string) => void;
  error?: string;
  renderRow: (row: T, index: number) => ReactNode;
  /** Classes for the grid that holds one row's fields. */
  rowGridClassName?: string;
}

/**
 * Repeatable rows (cameras, variants, colours…). Each row is a fieldset named
 * "Variant 2", with a labelled remove button; adding a row focuses its first
 * field and removing one returns focus to the add button.
 */
export function ListEditor<T extends { key: string }>({
  path,
  legend,
  description,
  rows,
  max,
  noun,
  onAdd,
  onRemove,
  error,
  renderRow,
  rowGridClassName = 'grid gap-4 sm:grid-cols-2',
}: ListEditorProps<T>): React.JSX.Element {
  const id = fieldId(path);
  const full = rows.length >= max;
  const capitalised = `${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
  const article = /^[aeiou]/i.test(noun) ? 'an' : 'a';
  return (
    <FieldGroup legend={legend} description={description}>
      {rows.length > 0 ? (
        <ol className="space-y-4">
          {rows.map((row, index) => (
            <li key={row.key}>
              <fieldset className="min-w-0 rounded-md border-2 border-dashed border-foreground/40 bg-amber-50/40 p-3 sm:p-4">
                <legend className="px-1 font-mono text-sm font-bold">
                  {capitalised} {index + 1}
                </legend>
                <div className="flex items-start gap-3">
                  <div className={`min-w-0 flex-1 ${rowGridClassName}`}>{renderRow(row, index)}</div>
                  <button
                    type="button"
                    onClick={() => {
                      onRemove(row.key);
                      focusSoon(id);
                    }}
                    className={`${iconButton} mt-7`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span className="sr-only">
                      Remove {noun} {index + 1}
                    </span>
                  </button>
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          id={id}
          type="button"
          onClick={onAdd}
          disabled={full}
          aria-describedby={describedBy(id, full, Boolean(error))}
          className={secondaryButton}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add {article} {noun}
        </button>
        {full ? (
          <p id={`${id}-hint`} className={hintClass}>
            That is the maximum of {max}.
          </p>
        ) : null}
      </div>
      <FieldError id={id} message={error} />
    </FieldGroup>
  );
}
