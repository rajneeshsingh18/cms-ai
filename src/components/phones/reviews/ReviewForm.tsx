'use client';

import Link from 'next/link';
import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation';
import { CheckCircle2, Loader2, Star } from 'lucide-react';
import { Component, createRef, useActionState, useEffect, useRef, useState, type RefObject } from 'react';
import { READER_REVIEW_LIMITS } from '@/lib/phones/types';
import { submitReaderReview } from './actions';
import {
  INITIAL_REVIEW_FORM_STATE,
  REVIEW_FIELDS,
  bodyLengthHint,
  failedSendState,
  reviewFormValues,
  shouldAnnounceLength,
  type ReviewField,
  type ReviewFormState,
} from './form-state';
import { RATING_WORDS } from './rating';

export interface ReviewFormProps {
  phoneId: string;
  /** Full phone name, for the hint under the review box. */
  phoneName: string;
  /** id of the visible heading that names the form ("Write a review"). */
  labelledBy: string;
}

const STARS = [1, 2, 3, 4, 5] as const;

// Template literals, not cn(): tailwind-merge would add ~8 KB to the page's JavaScript.
const fieldClass =
  'w-full rounded-xl border border-control bg-paper px-4 text-base text-graphite placeholder:text-steel aria-[invalid=true]:border-badge aria-[invalid=true]:shadow-[inset_0_0_0_1px_var(--color-badge)]';

function FieldError({ id, message }: { id: string; message?: string }): React.JSX.Element | null {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm font-medium text-badge">
      <span className="sr-only">Error: </span>
      {message}
    </p>
  );
}

/** The control to focus for a field with an error: the checked star (else the first) for the rating. */
function controlFor(form: HTMLFormElement, field: ReviewField): HTMLElement | null {
  const item = form.elements.namedItem(field);
  if (item instanceof RadioNodeList) {
    const radios = Array.from(item).filter((node): node is HTMLInputElement => node instanceof HTMLInputElement);
    return radios.find((radio) => radio.checked) ?? radios[0] ?? null;
  }
  return item instanceof HTMLElement ? item : null;
}

/** Focus without the browser's own scroll, then centre it so the sticky header and section nav never cover it. */
function moveFocus(element: HTMLElement | null | undefined): void {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'center' });
}

interface ReviewFormFieldsProps extends ReviewFormProps {
  /** Where the form starts: empty, or after a failed send with the reader's text (see ReviewForm). */
  initialState: ReviewFormState;
  formRef: RefObject<HTMLFormElement | null>;
  /** Called with true as a send starts and with false once the action has answered. */
  onSending: (sending: boolean) => void;
}

/**
 * The form itself, posting to the submitReaderReview Server Action. The star
 * picker is styled in CSS (reviews.css), so it looks and works the same
 * before the form hydrates. Fields stay uncontrolled and are refilled from
 * the action's `values`, because React resets a form after its action runs.
 * After a failed submit, focus moves to the first field to fix, or to the
 * message when no field is at fault; after success, to the confirmation.
 */
function ReviewFormFields({
  phoneId,
  phoneName,
  labelledBy,
  initialState,
  formRef,
  onSending,
}: ReviewFormFieldsProps): React.JSX.Element {
  const [state, formAction, pending] = useActionState(submitReaderReview, initialState);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const values = state.values ?? {};
  const errors = state.fieldErrors ?? {};
  const [rating, setRating] = useState(() => Number(values.rating) || 0);
  const [body, setBody] = useState(() => values.body ?? '');
  const [lengthAnnouncement, setLengthAnnouncement] = useState('');

  useEffect(() => {
    // A new state means the action answered (or the form has just mounted): no send is in flight.
    onSending(false);
    if (state.status === 'success') {
      moveFocus(successRef.current);
    } else if (state.status === 'error') {
      // Moving focus (rather than a live region) means a repeated message is read again too.
      const field = REVIEW_FIELDS.find((name) => state.fieldErrors?.[name]);
      moveFocus(field && formRef.current ? controlFor(formRef.current, field) : messageRef.current);
    }
  }, [state, formRef, onSending]);

  // Speak the length status after a pause in typing, not on every key.
  useEffect(() => {
    const timer = window.setTimeout(
      () => setLengthAnnouncement(shouldAnnounceLength(body) ? bodyLengthHint(body) : ''),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [body]);

  if (state.status === 'success') {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="mt-6 rounded-screen-sm bg-glass p-6 outline-none sm:p-8"
      >
        <CheckCircle2 className="size-9 text-graphite" strokeWidth={1.5} aria-hidden="true" />
        <p className="mt-4 font-condensed text-3xl leading-none font-extrabold tracking-tight">Review received</p>
        <p className="mt-3 max-w-xl text-lg text-pretty text-steel">
          Thanks! Your review will appear after a moderator approves it.
        </p>
      </div>
    );
  }

  const describedBy = (field: ReviewField, hint?: string): string | undefined =>
    [hint, errors[field] ? `rr-${field}-error` : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <form
      ref={formRef}
      action={formAction}
      // The button uses aria-disabled, not disabled, so focus stays on it while sending; this blocks a second submit.
      // React runs this before it starts the action, so ReviewForm knows a send is under way.
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else onSending(true);
      }}
      noValidate
      aria-labelledby={labelledBy}
      className="mt-6 space-y-7"
    >
      <input type="hidden" name="phoneId" value={phoneId} />

      {state.status === 'error' && state.message ? (
        <p
          ref={messageRef}
          tabIndex={-1}
          className="border-l-3 border-badge bg-glass py-3 pr-4 pl-4 font-semibold text-pretty text-graphite outline-none"
        >
          {state.message}
        </p>
      ) : null}

      {/* A radiogroup (allowed on fieldset) can carry aria-invalid; single radios cannot. */}
      <fieldset
        role="radiogroup"
        aria-labelledby="rr-rating-legend"
        aria-describedby={describedBy('rating')}
        aria-invalid={errors.rating ? true : undefined}
        className="min-w-0"
      >
        <legend id="rr-rating-legend" className="font-semibold">
          Your rating
        </legend>
        <div className="rr-stars mt-2 flex flex-wrap items-center gap-x-1 gap-y-2">
          {STARS.map((n) => (
            <span key={n} className="rr-star relative">
              <input
                id={`rr-rating-${n}`}
                type="radio"
                name="rating"
                value={n}
                required
                defaultChecked={values.rating === String(n)}
                onChange={() => setRating(n)}
                className="peer sr-only"
              />
              <label
                htmlFor={`rr-rating-${n}`}
                className="grid size-11 cursor-pointer place-items-center rounded-full select-none peer-focus-visible:outline-3 peer-focus-visible:outline-offset-0 peer-focus-visible:outline-graphite"
              >
                <Star aria-hidden="true" className="rr-star-icon size-8" strokeWidth={1.5} />
                <span className="sr-only">
                  {n === 1 ? '1 star' : `${n} stars`}: {RATING_WORDS[n - 1]}
                </span>
              </label>
            </span>
          ))}
          <span aria-hidden="true" className="ml-2 text-sm font-semibold text-steel tabular-nums">
            {rating ? `${RATING_WORDS[rating - 1]} · ${rating} of 5` : 'Choose 1 to 5 stars'}
          </span>
        </div>
        <FieldError id="rr-rating-error" message={errors.rating} />
      </fieldset>

      <div>
        <label htmlFor="rr-title" className="block font-semibold">
          Title <span className="font-normal text-steel">(optional)</span>
        </label>
        <input
          id="rr-title"
          name="title"
          type="text"
          autoComplete="off"
          maxLength={READER_REVIEW_LIMITS.title}
          placeholder="Sum it up in a few words"
          defaultValue={values.title}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy('title')}
          className={`${fieldClass} mt-2 h-12`}
        />
        <FieldError id="rr-title-error" message={errors.title} />
      </div>

      <div>
        <label htmlFor="rr-body" className="block font-semibold">
          Your review
        </label>
        <p id="rr-body-hint" className="mt-1 text-sm text-pretty text-steel">
          At least {READER_REVIEW_LIMITS.bodyMin} characters: what you like about the {phoneName}, and what you would
          change. Line breaks are kept.
        </p>
        <textarea
          id="rr-body"
          name="body"
          rows={7}
          required
          autoComplete="off"
          maxLength={READER_REVIEW_LIMITS.bodyMax}
          defaultValue={values.body}
          onChange={(event) => setBody(event.target.value)}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={describedBy('body', 'rr-body-hint')}
          className={`${fieldClass} mt-2 min-h-40 resize-y py-3 leading-relaxed`}
        />
        <div className="flex flex-wrap items-start justify-between gap-x-4">
          <FieldError id="rr-body-error" message={errors.body} />
          <p aria-hidden="true" className="mt-2 ml-auto text-sm text-steel tabular-nums">
            {bodyLengthHint(body)}
          </p>
        </div>
        <p aria-live="polite" className="sr-only">
          {lengthAnnouncement}
        </p>
      </div>

      <div>
        <label htmlFor="rr-name" className="block font-semibold">
          Your name
        </label>
        <p id="rr-name-hint" className="mt-1 text-sm text-steel">
          Shown with your review. A first name is fine.
        </p>
        <input
          id="rr-name"
          name="name"
          type="text"
          required
          autoComplete="given-name"
          autoCapitalize="words"
          maxLength={READER_REVIEW_LIMITS.name}
          defaultValue={values.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy('name', 'rr-name-hint')}
          className={`${fieldClass} mt-2 h-12 sm:max-w-sm`}
        />
        <FieldError id="rr-name-error" message={errors.name} />
      </div>

      {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="rr-website">Leave this field empty</label>
        <input id="rr-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-4 border-t border-hairline pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-sm text-pretty text-steel">
          A moderator reads every review before it appears. We don&apos;t ask for your email address, and we don&apos;t
          store your IP address with your review. See our{' '}
          <Link href="/privacy" prefetch={false} className="font-semibold text-graphite underline underline-offset-4">
            privacy policy
          </Link>
          .
        </p>
        <button
          type="submit"
          aria-disabled={pending || undefined}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-graphite px-6 font-semibold text-paper transition-colors hover:bg-badge aria-disabled:cursor-progress aria-disabled:opacity-80"
        >
          {pending ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          {pending ? 'Sending…' : 'Send review'}
        </button>
      </div>
    </form>
  );
}

interface ReviewFormBoundaryState {
  /** The last error caught below, wrapped in a new object each time so each failure is handled once. */
  caught: { error: unknown } | null;
}

/**
 * The reader-review form (ADR-020).
 *
 * The Server Action stays the form's action, so the form also posts without
 * JavaScript. With JavaScript, a send that fails on the way (offline, a proxy
 * error, a deploy since the page loaded) rejects the action, and
 * useActionState throws that while rendering. This boundary catches it and
 * mounts the form again with the reader's text and a message, where the
 * page's error screen would otherwise replace the page and the text. Errors
 * while no send is under way go up to that screen as before.
 */
export default class ReviewForm extends Component<ReviewFormProps, ReviewFormBoundaryState> {
  state: ReviewFormBoundaryState = { caught: null };

  private readonly formRef = createRef<HTMLFormElement>();
  /** A send has started and the action has not answered yet. */
  private sending = false;
  /** The state the form came back with after the last failed send. */
  private recovery: { caught: { error: unknown }; state: ReviewFormState } | null = null;

  static getDerivedStateFromError(error: unknown): ReviewFormBoundaryState {
    // Redirects and not-found from an action are signals for Next.js's own boundaries.
    unstable_rethrow(error);
    return { caught: { error } };
  }

  private readonly onSending = (sending: boolean): void => {
    this.sending = sending;
  };

  render(): React.JSX.Element {
    const { caught } = this.state;
    if (caught && this.recovery?.caught !== caught) {
      // Not a failed send (a bug, say): the page's error boundary deals with it, as before.
      if (!this.sending) throw caught.error;
      // React removes the failed form only when this render commits, so it still holds
      // everything the reader typed, including edits made while the send was pending.
      const form = this.formRef.current;
      const values = form ? reviewFormValues(new FormData(form)) : {};
      this.recovery = { caught, state: failedSendState(values, unstable_isUnrecognizedActionError(caught.error)) };
    }
    return (
      <ReviewFormFields
        {...this.props}
        initialState={this.recovery?.state ?? INITIAL_REVIEW_FORM_STATE}
        formRef={this.formRef}
        onSending={this.onSending}
      />
    );
  }
}
