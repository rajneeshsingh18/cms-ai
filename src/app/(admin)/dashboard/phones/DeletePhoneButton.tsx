'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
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
import { deletePhoneAction, type DeletePhoneResult } from './actions';

const retro =
  'rounded-md border-2 border-foreground bg-amber-100 text-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-amber-200 hover:shadow-none';
const destructive =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 border-red-800 bg-red-700 px-4 font-mono text-sm font-semibold text-white shadow-[2px_2px_0px_0px_rgba(127,29,29,1)] transition-[translate,box-shadow] enabled:hover:translate-x-0.5 enabled:hover:translate-y-0.5 enabled:hover:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

interface DeletePhoneButtonProps {
  id: string;
  name: string;
  published: boolean;
  /** Reader reviews of this phone; they are deleted with it. */
  reviewCount?: number;
  /** Where to go afterwards; omit to stay (the list refreshes itself). */
  redirectTo?: string;
  /** Called before navigating away, e.g. to switch off an unsaved-changes guard. */
  onDeleted?: () => void;
  /** Element to focus after a delete that stays on the page (the row's button disappears). */
  focusAfterId?: string;
  /** The kind's delete action; phones by default, laptops pass theirs (ADR-021). */
  deleteAction?: (id: string) => Promise<DeletePhoneResult>;
  /** "phone" or "laptop", for the wording. */
  noun?: string;
}

/** Delete with a confirmation dialog: a phone, its page and its reader reviews go for good. */
export default function DeletePhoneButton({
  id,
  name,
  published,
  reviewCount = 0,
  redirectTo,
  onDeleted,
  focusAfterId,
  deleteAction = deletePhoneAction,
  noun = 'phone',
}: DeletePhoneButtonProps): React.JSX.Element {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const remove = (): void => {
    startTransition(async () => {
      const result = await deleteAction(id);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      onDeleted?.();
      if (redirectTo) router.replace(redirectTo);
      else if (focusAfterId) requestAnimationFrame(() => document.getElementById(focusAfterId)?.focus());
    });
  };

  const reviews =
    reviewCount > 0 ? ` Its ${reviewCount} reader ${reviewCount === 1 ? 'review is' : 'reviews are'} deleted too.` : '';

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" disabled={pending} className={destructive}>
          <Trash2 className="size-4" aria-hidden="true" />
          {pending ? 'Deleting…' : 'Delete'}
          <span className="sr-only"> {name}</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="border-2 border-foreground bg-amber-50">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-serif">Delete the {name}?</AlertDialogTitle>
          <AlertDialogDescription className="font-mono">
            {published ? 'The page goes offline and its address stops working. ' : ''}The {noun} is removed for good and
            this cannot be undone.{reviews}
            {published ? ' To hide it but keep everything, unpublish it instead.' : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className={retro}>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={remove} className="rounded-md bg-red-600 text-white">
            Delete {noun}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
