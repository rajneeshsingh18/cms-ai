'use client';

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
import { Button } from '@/components/ui/button';
import { deleteMessageAction, setMessageReadAction, type MessageActionResult } from './actions';

function report(result: MessageActionResult): void {
  if (result.success) toast.success(result.success);
  if (result.error) toast.error(result.error);
}

const retro =
  'rounded-md border-2 border-foreground bg-amber-100 text-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-amber-200 hover:shadow-none disabled:opacity-60';

/** Mark read/unread and delete (with confirmation: deleting cannot be undone). */
export default function MessageActions({
  messageId,
  read,
  senderName,
}: {
  messageId: string;
  read: boolean;
  senderName: string;
}): React.JSX.Element {
  const [pending, startTransition] = useTransition();

  const run = (action: (formData: FormData) => Promise<MessageActionResult>, extra: Record<string, string> = {}) => {
    const formData = new FormData();
    formData.set('messageId', messageId);
    for (const [key, value] of Object.entries(extra)) formData.set(key, value);
    startTransition(async () => report(await action(formData)));
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => run(setMessageReadAction, { read: String(!read) })}
        className={retro}
      >
        {read ? 'Mark as unread' : 'Mark as read'}
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={pending}
            className="rounded-md border-2 border-red-800 shadow-[2px_2px_0px_0px_rgba(127,29,29,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none"
          >
            Delete
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="border-2 border-foreground bg-amber-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif">Delete the message from {senderName}?</AlertDialogTitle>
            <AlertDialogDescription className="font-mono">
              The message is removed permanently. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={retro}>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(deleteMessageAction)} className="rounded-md bg-red-600 text-white">
              Delete message
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
