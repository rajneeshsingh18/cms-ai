'use client';

import Link from 'next/link';
import { CheckCircle2, ChevronDown, Loader2 } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { CONTACT_LIMITS, CONTACT_TOPICS, type ContactField, type ContactFormState } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { sendContactMessage } from './actions';

const INITIAL: ContactFormState = { status: 'idle' };
const FIELD_ORDER: ContactField[] = ['name', 'email', 'topic', 'message'];

const fieldClass =
  'w-full rounded-xl border bg-paper px-4 text-base text-graphite placeholder:text-steel aria-[invalid=true]:border-badge';

function FieldError({ id, message }: { id: string; message?: string }): React.JSX.Element | null {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm font-medium text-badge">
      {message}
    </p>
  );
}

function Form({ onSendAnother }: { onSendAnother: () => void }): React.JSX.Element {
  const [state, formAction, pending] = useActionState(sendContactMessage, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const errors = state.fieldErrors ?? {};

  // After a failed submit, move focus to the first field that needs fixing; after success, to the confirmation.
  useEffect(() => {
    if (state.status === 'success') {
      successRef.current?.focus();
      return;
    }
    const first = FIELD_ORDER.find((field) => state.fieldErrors?.[field]);
    const element = first ? formRef.current?.elements.namedItem(first) : null;
    if (element instanceof HTMLElement) element.focus();
  }, [state]);

  if (state.status === 'success') {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className="outline-none">
        <CheckCircle2 className="size-10 text-graphite" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="mt-4 font-condensed text-4xl font-extrabold tracking-tight">Message sent</h2>
        <p className="mt-3 max-w-md text-lg text-steel">
          Thanks for writing. We&apos;ll reply to the email address you gave.
        </p>
        <button
          type="button"
          onClick={onSendAnother}
          className="mt-8 inline-flex h-11 items-center rounded-full border border-control px-5 font-semibold transition-colors hover:border-graphite hover:bg-graphite hover:text-paper"
        >
          Send another message
        </button>
      </div>
    );
  }

  const describedBy = (field: ContactField, hint?: string): string | undefined =>
    [hint, errors[field] ? `${field}-error` : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <form ref={formRef} action={formAction} noValidate className="space-y-6">
      {/* Polite live region: announces the form-level result to screen readers. */}
      <div aria-live="polite" className="empty:hidden">
        {state.status === 'error' && state.message ? (
          <p className="rounded-xl border border-badge bg-paper px-4 py-3 font-medium text-badge">{state.message}</p>
        ) : null}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="block font-semibold">
            Your name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={CONTACT_LIMITS.name}
            defaultValue={state.values?.name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy('name')}
            className={cn(fieldClass, 'mt-2 h-12 border-control')}
          />
          <FieldError id="name-error" message={errors.name} />
        </div>
        <div>
          <label htmlFor="contact-email" className="block font-semibold">
            Email address
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            maxLength={CONTACT_LIMITS.email}
            placeholder="name@example.com"
            defaultValue={state.values?.email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={describedBy('email', 'email-hint')}
            className={cn(fieldClass, 'mt-2 h-12 border-control')}
          />
          <p id="email-hint" className="mt-2 text-sm text-steel">
            We only use it to reply to you.
          </p>
          <FieldError id="email-error" message={errors.email} />
        </div>
      </div>

      <div>
        <label htmlFor="contact-topic" className="block font-semibold">
          What is it about?
        </label>
        <div className="relative mt-2">
          <select
            id="contact-topic"
            name="topic"
            defaultValue={state.values?.topic || 'general'}
            aria-invalid={errors.topic ? true : undefined}
            aria-describedby={describedBy('topic')}
            className={cn(fieldClass, 'h-12 cursor-pointer appearance-none border-control pr-11')}
          >
            {Object.entries(CONTACT_TOPICS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-steel"
            aria-hidden="true"
          />
        </div>
        <FieldError id="topic-error" message={errors.topic} />
      </div>

      <div>
        <label htmlFor="contact-message" className="block font-semibold">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={7}
          autoComplete="off"
          maxLength={CONTACT_LIMITS.messageMax}
          defaultValue={state.values?.message}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={describedBy('message', 'message-hint')}
          className={cn(fieldClass, 'mt-2 resize-y border-control py-3 leading-relaxed')}
        />
        <p id="message-hint" className="mt-2 text-sm text-steel">
          At least {CONTACT_LIMITS.messageMin} characters. For a correction, include the article link.
        </p>
        <FieldError id="message-error" message={errors.message} />
      </div>

      {/* Honeypot: hidden from people and assistive tech, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="flex flex-col gap-4 border-t border-hairline pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-steel">
          By sending this you agree to our{' '}
          <Link href="/privacy" className="font-semibold text-graphite underline underline-offset-4">
            privacy policy
          </Link>
          .
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-graphite px-6 font-semibold text-paper transition-colors hover:bg-badge disabled:cursor-progress disabled:opacity-80"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  );
}

/**
 * Contact form. `useActionState` cannot be reset, so "Send another message"
 * remounts the form with a new key.
 */
export default function ContactForm(): React.JSX.Element {
  const [round, setRound] = useState(0);
  return <Form key={round} onSendAnother={() => setRound((value) => value + 1)} />;
}
