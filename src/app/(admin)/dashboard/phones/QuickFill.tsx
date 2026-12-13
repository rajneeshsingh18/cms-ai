import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { PHONE_LIMITS } from '@/lib/phones/types';
import { fillPhoneWithAiAction, type AiFillResult } from './actions';
import { CheckboxField, hintClass, inputClass, labelClass, primaryButton } from './form-fields';
import { fieldId, quickFillStatus, type DraftFill, type FillResult, type QuickFillOutcome } from './form-model';

interface QuickFillProps<Fill> {
  aiConfigured: boolean;
  brand: string;
  model: string;
  /** Merges the values into the form (never saves) and reports what changed. */
  onApply: (fill: Fill, overwrite: boolean) => Pick<FillResult, 'changes' | 'kept'>;
  /** The kind's extraction action; phones by default, laptops pass theirs (ADR-021). */
  onFill?: (sourceText: string, hint: { brand: string; model: string }) => Promise<AiFillResult<Fill>>;
}

const SOURCE_PATH = 'aiSource';

/**
 * "Paste a spec sheet, press Fill with AI": the fastest way to fill the
 * specifications. Values only land in the form; the admin checks them and
 * saves. When Gemini is not configured, the section says so instead.
 */
export default function QuickFill<Fill = DraftFill>({
  aiConfigured,
  brand,
  model,
  onApply,
  onFill = fillPhoneWithAiAction as unknown as NonNullable<QuickFillProps<Fill>['onFill']>,
}: QuickFillProps<Fill>): React.JSX.Element {
  const [source, setSource] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<QuickFillOutcome | null>(null);

  if (!aiConfigured) {
    return (
      <div className="rounded-md border-2 border-foreground bg-amber-100 p-4 font-mono text-sm">
        <p className="font-bold">AI fill is not set up on this server.</p>
        <p className="mt-2">
          Add <code className="rounded bg-white px-1.5 py-0.5">GEMINI_API_KEY</code> to the environment and restart the
          site to paste a spec sheet and fill the form in one go. Until then, type the specs in the sections below.
        </p>
      </div>
    );
  }

  const id = fieldId(SOURCE_PATH);

  const run = async (): Promise<void> => {
    if (running) return;
    setRunning(true);
    setError(null);
    setOutcome(null);
    try {
      const result = await onFill(source, { brand, model });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const merged = onApply(result.fill, overwrite);
      setOutcome({ changes: merged.changes, kept: merged.kept, warning: result.warning });
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setRunning(false);
    }
  };

  const filledCount = outcome?.changes.length ?? 0;
  const { status, screenReaderExtra } = quickFillStatus(running, error, outcome);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={id} className={labelClass}>
          Spec sheet text
        </label>
        <textarea
          id={id}
          value={source}
          onChange={(event) => setSource(event.target.value)}
          maxLength={PHONE_LIMITS.aiSourceText}
          rows={8}
          placeholder="Paste the specifications from the maker's website or a press release…"
          aria-describedby={`${id}-hint ${id}-status`}
          className={`${inputClass} resize-y leading-relaxed`}
        />
        <p id={`${id}-hint`} className={hintClass}>
          AI copies only what the text says, and leaves anything it cannot find empty. Prices are filled only when the
          text gives rupee prices.{' '}
          <span className="tabular-nums">
            {source.length.toLocaleString('en-IN')} / {PHONE_LIMITS.aiSourceText.toLocaleString('en-IN')} characters.
          </span>
        </p>
      </div>

      <CheckboxField
        path="aiOverwrite"
        label="Replace values I already typed"
        checked={overwrite}
        onChange={setOverwrite}
        hint="Off: only empty fields are filled. Brand and model are never replaced."
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={source.trim() === ''}
          aria-disabled={running || undefined}
          aria-describedby={`${id}-status`}
          className={`${primaryButton} aria-disabled:cursor-progress aria-disabled:opacity-70`}
        >
          {running ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
          {running ? 'Reading…' : 'Fill with AI'}
        </button>
        {/* One live region for progress, results, warnings and errors (errors are about the text or the AI service). */}
        <p
          id={`${id}-status`}
          role="status"
          className={`font-mono text-sm font-semibold ${error ? 'text-red-800' : ''}`}
        >
          {error ? <span className="sr-only">Error: </span> : null}
          {status}
          {/* The warning and kept-values note below are not live regions, so they are spoken from here. */}
          {screenReaderExtra ? <span className="sr-only"> {screenReaderExtra}</span> : null}
        </p>
      </div>

      {outcome?.warning ? (
        <p className="rounded-md border-2 border-amber-900 bg-amber-100 p-3 font-mono text-sm font-semibold text-amber-950">
          {outcome.warning}
        </p>
      ) : null}

      {outcome && filledCount > 0 ? (
        <details className="rounded-md border-2 border-foreground/25 bg-amber-50/50 p-3">
          <summary className="min-h-11 cursor-pointer content-center font-mono text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground">
            Show the {filledCount} filled {filledCount === 1 ? 'value' : 'values'}
          </summary>
          <ul className="mt-2 space-y-1 font-mono text-sm">
            {outcome.changes.map((change) => (
              <li key={change.path} className="break-words">
                <span className="font-semibold">{change.label}:</span> {change.value}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {outcome && outcome.kept.length > 0 ? (
        <p className={hintClass}>
          Kept what you had already entered for: {outcome.kept.join(', ')}. Tick &ldquo;Replace values I already
          typed&rdquo; and fill again to use the text&rsquo;s values instead.
        </p>
      ) : null}
    </div>
  );
}
