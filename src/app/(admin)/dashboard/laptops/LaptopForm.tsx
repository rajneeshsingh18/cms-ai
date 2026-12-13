'use client';

import { ArrowLeft, ExternalLink, Eye } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DeletePhoneButton from '@/app/(admin)/dashboard/phones/DeletePhoneButton';
import QuickFill from '@/app/(admin)/dashboard/phones/QuickFill';
import { Section, primaryButton, secondaryButton, secondaryLink } from '@/app/(admin)/dashboard/phones/form-fields';
import type { AdminLaptopRecord } from '@/lib/laptops/admin';
import { laptopName } from '@/lib/laptops/format';
import { deleteLaptopAction, fillLaptopWithAiAction, saveLaptopAction, type SaveLaptopResult } from './actions';
import BasicsFields from './BasicsFields';
import LookFields from './LookFields';
import PricesFields from './PricesFields';
import ReviewFields from './ReviewFields';
import SeoFields from './SeoFields';
import SpecsFields from './SpecsFields';
import {
  SECTION_TITLES,
  countLaptopFilled,
  emptyLaptopDraft,
  fieldId,
  laptopDraftFromRecord,
  laptopDraftToInput,
  laptopErrorSummary,
  mergeLaptopAiFill,
  nextRowKey,
  remapLaptopErrorPaths,
  saveButtonLabel,
  sectionOf,
  type FieldErrors,
  type LaptopDraft,
  type LaptopDraftFill,
  type LaptopFillResult,
  type SectionId,
} from './form-model';

interface LaptopFormProps {
  /** The laptop being edited, or null for a new one. */
  record: AdminLaptopRecord | null;
  aiConfigured: boolean;
  /** "example.com", for address previews. */
  siteHost: string;
}

interface SavedState {
  id: string | null;
  slug: string | null;
  published: boolean;
  /** The draft as last saved, to tell whether there are unsaved changes. */
  snapshot: string;
}

const INITIAL_OPEN: Record<SectionId, boolean> = {
  basics: true,
  ai: true,
  look: false,
  specs: false,
  prices: false,
  review: false,
  seo: false,
};

const LEAVE_WARNING = 'You have unsaved changes. Leave this page and lose them?';

/**
 * The laptop editor (ADR-021): PhoneForm with laptop bindings. The quick path
 * is: brand and model, paste a spec sheet into Quick fill, check, Publish.
 * Every other section is optional and starts collapsed, showing how much of
 * it is filled. Values live in one draft object of strings; saving sends it
 * through laptopDraftToInput to saveLaptopAction, which validates it with the
 * same schema the database writes use and answers with field errors keyed by
 * path. (Kept as a twin of PhoneForm on purpose: see ADR-021.)
 */
export default function LaptopForm({ record, aiConfigured, siteHost }: LaptopFormProps): React.JSX.Element {
  const router = useRouter();
  const [initial] = useState<LaptopDraft>(() => (record ? laptopDraftFromRecord(record) : emptyLaptopDraft()));
  const [draft, setDraft] = useState<LaptopDraft>(initial);
  const [saved, setSaved] = useState<SavedState>(() => ({
    id: record?.id ?? null,
    slug: record?.slug ?? null,
    published: record?.published ?? false,
    snapshot: JSON.stringify(initial),
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** A new laptop's first save succeeded and its edit page is loading: no more saves from this form. */
  const [opening, setOpening] = useState(false);
  const [open, setOpen] = useState(INITIAL_OPEN);
  const [reviewSeen, setReviewSeen] = useState(false);
  const [summaryFocus, setSummaryFocus] = useState(0);

  const summaryRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef(draft);
  /** The laptop's id and `updatedAt` as this form last loaded or saved it (see PhoneForm). */
  const versionRef = useRef({ id: record?.id ?? null, updatedAt: record?.updatedAt ?? null });
  const savingRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const saveRef = useRef<() => void>(() => {});

  const snapshot = useMemo(() => JSON.stringify(draft), [draft]);
  const dirty = snapshot !== saved.snapshot;
  const summary = useMemo(() => laptopErrorSummary(errors, draft), [errors, draft]);

  // The editor (about 100 KB) loads the first time the Review section opens, then stays.
  if (open.review && !reviewSeen) setReviewSeen(true);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  // Keep focused fields clear of the sticky action bar (WCAG 2.4.11).
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingBottom;
    root.style.scrollPaddingBottom = '10rem';
    return () => {
      root.style.scrollPaddingBottom = previous;
    };
  }, []);

  // Unsaved changes: the browser asks before closing or reloading; in-app links ask first.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = (event: MouseEvent): void => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self')) return;
      if (anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.pathname === window.location.pathname && url.hash) return;
      if (window.confirm(LEAVE_WARNING)) {
        allowLeaveRef.current = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  // Ctrl+S / Cmd+S saves with the current Published setting.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setSectionOpen = useCallback((section: SectionId, value: boolean) => {
    setOpen((current) => (current[section] === value ? current : { ...current, [section]: value }));
  }, []);

  const openSections = useCallback((sections: readonly SectionId[]) => {
    setOpen((current) => {
      const closed = sections.filter((section) => !current[section]);
      return closed.length === 0 ? current : { ...current, ...Object.fromEntries(closed.map((s) => [s, true])) };
    });
  }, []);

  const applyFill = useCallback(
    (fill: LaptopDraftFill, overwrite: boolean): LaptopFillResult => {
      const result = mergeLaptopAiFill(draftRef.current, fill, { overwrite, makeKey: nextRowKey });
      draftRef.current = result.draft;
      setDraft(result.draft);
      openSections(result.changes.map((change) => change.section));
      return result;
    },
    [openSections],
  );

  const goToField = (path: string): void => {
    const section = sectionOf(path);
    openSections([section]);
    requestAnimationFrame(() => {
      const target =
        document.getElementById(fieldId(path)) ?? document.querySelector<HTMLElement>(`#section-${section} > summary`);
      target?.focus();
      target?.scrollIntoView({ block: 'center' });
    });
  };

  const save = async (publish: boolean): Promise<void> => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    const publishedBefore = draftRef.current.published;
    const submitted: LaptopDraft = { ...draftRef.current, published: publish };
    setDraft(submitted);
    const { input, rowMap } = laptopDraftToInput(submitted);
    const version = versionRef.current;

    let result: SaveLaptopResult;
    try {
      result = await saveLaptopAction(version.id, input, version.updatedAt);
    } catch {
      result = { ok: false, message: 'Could not reach the server. Your changes are still here; try again.' };
    } finally {
      savingRef.current = false;
      setSaving(false);
    }

    if (!result.ok) {
      // A failed Publish leaves the Published box as it was.
      if (publish !== publishedBefore) setDraft((current) => ({ ...current, published: publishedBefore }));
      const fieldErrors = result.fieldErrors ? remapLaptopErrorPaths(result.fieldErrors, rowMap) : {};
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length > 0) {
        setProblem(null);
        openSections(Object.keys(fieldErrors).map(sectionOf));
        setSummaryFocus((count) => count + 1);
      } else {
        setProblem(result.message);
      }
      toast.error(result.message);
      return;
    }

    const { id, slug, published, updatedAt, message } = result;
    versionRef.current = { id, updatedAt };
    const savedDraft: LaptopDraft = { ...submitted, slug, slugEdited: true, published };
    setDraft((current) => ({ ...current, slug, slugEdited: true, published }));
    setSaved({ id, slug, published, snapshot: JSON.stringify(savedDraft) });
    setErrors({});
    setProblem(null);
    toast.success(message);
    if (version.id === null) {
      // First save of a new laptop: continue on its edit page, and lock this form until it opens (see PhoneForm).
      savingRef.current = true;
      setOpening(true);
      allowLeaveRef.current = true;
      router.replace(`/dashboard/laptops/${id}`);
    }
  };

  useEffect(() => {
    saveRef.current = () => void save(draftRef.current.published);
  });

  const update = setDraft;
  const fieldProps = { draft, update, errors };
  const heading = record ? `Edit ${laptopName(record.brand, record.model)}` : 'New laptop';
  const neverLive = !saved.published;
  const showPublishShortcut = !draft.published && neverLive;
  const mainLabel = saveButtonLabel(draft.published, saved.published);

  const sectionStatus = (section: SectionId): string => {
    const toFix = summary.filter((item) => item.section === section).length;
    const fix = toFix > 0 ? `${toFix} to fix · ` : '';
    if (section === 'basics') {
      return draft.brand.trim() && draft.model.trim() ? `${fix}Brand and model set` : `${fix}Brand and model needed`;
    }
    if (section === 'ai') return aiConfigured ? 'Paste a spec sheet' : 'Not set up';
    const filled = countLaptopFilled(draft, section);
    return `${fix}${filled === 0 ? 'Optional, empty' : `${filled} filled`}`;
  };

  const section = (id: SectionId, children: React.ReactNode): React.JSX.Element => (
    <Section
      id={id}
      title={SECTION_TITLES[id]}
      status={sectionStatus(id)}
      open={open[id]}
      onToggle={(value) => setSectionOpen(id, value)}
    >
      {children}
    </Section>
  );

  let barStatus = 'Not saved yet';
  if (opening) barStatus = 'Saved. Opening the edit page…';
  else if (saving) barStatus = 'Saving…';
  else if (dirty) barStatus = saved.id ? 'Unsaved changes. Previews show the last save.' : 'Not saved yet';
  else if (saved.id) barStatus = saved.published ? 'All changes saved. The page is live.' : 'Saved as a draft.';

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/laptops"
          className="inline-flex min-h-11 items-center gap-2 font-mono text-sm underline underline-offset-2 hover:text-foreground/70 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All laptops
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 id="laptop-form-title" className="font-serif text-3xl font-bold tracking-wide break-words md:text-4xl">
            {heading}
          </h1>
          {saved.id ? (
            <span
              className={`inline-block rounded-none border-2 px-2 py-0.5 font-mono text-xs font-bold ${
                saved.published
                  ? 'border-green-900 bg-green-200 text-green-900'
                  : 'border-amber-900 bg-amber-200 text-amber-900'
              }`}
            >
              {saved.published ? 'Published' : 'Draft'}
            </span>
          ) : null}
        </div>
        <p className="max-w-3xl font-mono text-sm text-foreground/80">
          Type the brand and model, paste a spec sheet into Quick fill, check what it filled in, then press Publish.
          Everything else is optional.
        </p>
      </div>

      {summary.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          aria-labelledby="laptop-form-errors"
          className="rounded-lg border-2 border-red-800 bg-red-50 p-4 font-mono focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground md:p-6"
        >
          <h2 id="laptop-form-errors" className="font-serif text-xl font-bold text-red-900">
            {summary.length === 1 ? 'There is 1 problem to fix' : `There are ${summary.length} problems to fix`}
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
            {summary.map((item) => (
              <li key={item.path}>
                <a
                  href={`#${fieldId(item.path)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    goToField(item.path);
                  }}
                  className="font-semibold text-red-900 underline underline-offset-2 hover:no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  {item.label}: {item.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {problem ? (
        <div
          role="alert"
          className="rounded-lg border-2 border-red-800 bg-red-50 p-4 font-mono text-sm font-semibold text-red-900"
        >
          {problem}
        </div>
      ) : null}

      <form
        noValidate
        aria-labelledby="laptop-form-title"
        onSubmit={(event) => event.preventDefault()}
        className="space-y-6"
      >
        {section(
          'basics',
          <BasicsFields {...fieldProps} savedSlug={saved.slug} savedPublished={saved.published} siteHost={siteHost} />,
        )}
        {section(
          'ai',
          <QuickFill
            aiConfigured={aiConfigured}
            brand={draft.brand}
            model={draft.model}
            onApply={applyFill}
            onFill={fillLaptopWithAiAction}
          />,
        )}
        {section('look', <LookFields {...fieldProps} />)}
        {section('specs', <SpecsFields {...fieldProps} />)}
        {section('prices', <PricesFields {...fieldProps} />)}
        {section('review', reviewSeen ? <ReviewFields {...fieldProps} /> : null)}
        {section('seo', <SeoFields {...fieldProps} siteHost={siteHost} />)}

        {record ? (
          <section aria-labelledby="laptop-delete-title" className="rounded-lg border-2 border-red-800/60 p-4 md:p-6">
            <h2 id="laptop-delete-title" className="font-serif text-xl font-bold">
              Delete this laptop
            </h2>
            <p className="mt-2 max-w-2xl font-mono text-sm text-foreground/80">
              Removes the laptop, its page and its reader reviews for good. To take the page down but keep the data,
              untick Published and save instead.
            </p>
            <div className="mt-4">
              <DeletePhoneButton
                id={record.id}
                name={laptopName(record.brand, record.model)}
                published={saved.published}
                redirectTo="/dashboard/laptops"
                onDeleted={() => {
                  allowLeaveRef.current = true;
                }}
                deleteAction={deleteLaptopAction}
                noun="laptop"
              />
            </div>
          </section>
        ) : null}

        <div className="sticky bottom-0 z-20 -mx-4 border-t-2 border-foreground bg-amber-50 px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <p className="mr-auto basis-full font-mono text-sm sm:basis-auto">{barStatus}</p>
            {saved.id && !saved.published ? (
              <a
                href={`/api/phones/preview?id=${saved.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className={secondaryLink}
              >
                <Eye className="size-4" aria-hidden="true" />
                Preview
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
            {saved.published && saved.slug ? (
              <a href={`/laptops/${saved.slug}`} target="_blank" rel="noopener noreferrer" className={secondaryLink}>
                <ExternalLink className="size-4" aria-hidden="true" />
                View live
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => void save(draft.published)}
              aria-disabled={saving || opening || undefined}
              className={`${showPublishShortcut ? secondaryButton : primaryButton} aria-disabled:cursor-progress aria-disabled:opacity-70`}
            >
              {mainLabel}
            </button>
            {showPublishShortcut ? (
              <button
                type="button"
                onClick={() => void save(true)}
                aria-disabled={saving || opening || undefined}
                className={`${primaryButton} aria-disabled:cursor-progress aria-disabled:opacity-70`}
              >
                Publish
              </button>
            ) : null}
          </div>
        </div>
      </form>
    </div>
  );
}
