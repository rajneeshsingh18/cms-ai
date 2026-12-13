'use client';

import { useEffect, useRef, useTransition } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { ReaderReviewStatus } from '@/lib/phones/types';
import { deleteReaderReviewAction, setReaderReviewStatusAction, type ReviewModerationResult } from './actions';
import { ACTION_LABELS, statusActions } from './queue';

const retro =
  'rounded-md border-2 border-foreground bg-amber-100 text-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-amber-200 hover:shadow-none disabled:opacity-60';
const primary =
  'rounded-md border-2 border-foreground bg-foreground text-amber-50 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-foreground hover:shadow-none disabled:opacity-60';
const destructive =
  'rounded-md border-2 border-red-800 shadow-[2px_2px_0px_0px_rgba(127,29,29,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none';

/**
 * After a successful change the review leaves the current tab, and the
 * button that had focus goes with it. Move keyboard focus to the next review
 * in the list (or the previous one, or the page heading) so a moderator can
 * keep working through the queue from the keyboard.
 */
function focusAfterRemoval(neighbour: Element | null): void {
  requestAnimationFrame(() => {
    const target = neighbour?.isConnected ? neighbour.querySelector<HTMLElement>('button:not(:disabled)') : null;
    (target ?? document.getElementById('reviews-heading'))?.focus();
  });
}

/** Approve / reject / delete for one review. Delete asks first: it cannot be undone. */
export default function ReviewActions({
  reviewId,
  status,
  reviewerName,
}: {
  reviewId: string;
  status: ReaderReviewStatus;
  reviewerName: string;
}): React.JSX.Element {
  const [pending, startTransition] = useTransition();
  const groupRef = useRef<HTMLDivElement>(null);
  // The button to give focus back to after a failed action: disabling it while pending dropped focus.
  const refocus = useRef<string | null>(null);

  useEffect(() => {
    if (pending || !refocus.current) return;
    groupRef.current?.querySelector<HTMLElement>(`[data-action="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [pending]);

  const run = (
    key: string,
    action: (formData: FormData) => Promise<ReviewModerationResult>,
    extra: Record<string, string> = {},
  ): void => {
    const formData = new FormData();
    formData.set('reviewId', reviewId);
    for (const [name, value] of Object.entries(extra)) formData.set(name, value);
    const item = groupRef.current?.closest('li');
    const neighbour = item?.nextElementSibling ?? item?.previousElementSibling ?? null;
    startTransition(async () => {
      const result = await action(formData);
      if (result.success) {
        toast.success(result.success);
        focusAfterRemoval(neighbour);
      } else {
        toast.error(result.error ?? 'Something went wrong. Refresh the page and try again.');
        refocus.current = key;
      }
    });
  };

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={`Moderate the review by ${reviewerName}`}
      aria-busy={pending || undefined}
      className="flex flex-wrap gap-2"
    >
      {statusActions(status).map((next) => (
        <Button
          key={next}
          type="button"
          size="sm"
          data-action={next}
          disabled={pending}
          onClick={() => run(next, setReaderReviewStatusAction, { status: next })}
          className={`h-11 px-4 font-mono ${next === 'approved' ? primary : retro}`}
        >
          {ACTION_LABELS[next]}
        </Button>
      ))}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            data-action="delete"
            disabled={pending}
            className={`h-11 px-4 font-mono ${destructive}`}
          >
            Delete
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="border-2 border-foreground bg-amber-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif">Delete the review by {reviewerName}?</AlertDialogTitle>
            <AlertDialogDescription className="font-mono">
              The review is removed permanently. This cannot be undone.
              {status === 'approved' ? ' It also stops counting towards the phone’s reader rating.' : ''}
              {status !== 'rejected' ? ' To hide it but keep a record, reject it instead.' : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={retro}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => run('delete', deleteReaderReviewAction)}
              className="rounded-md bg-red-600 text-white"
            >
              Delete review
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
