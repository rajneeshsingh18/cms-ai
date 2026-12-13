import type { Metadata } from 'next';
import { Prisma } from '@prisma/client';
import { requireAdminPage } from '@/lib/auth';
import { contactTopicLabel } from '@/lib/contact';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import MessageActions from './MessageActions';

export const metadata: Metadata = { title: 'Messages' };

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** Newest 200 messages; null when the table has not been created on this database yet. */
async function loadMessages() {
  try {
    return await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') return null;
    logger.error('messages.load_failed', { error });
    throw error;
  }
}

/**
 * Admin inbox for the public contact form. Message text is rendered as
 * plain text (React escapes it), never as HTML.
 */
export default async function MessagesPage(): Promise<React.JSX.Element> {
  await requireAdminPage();
  const messages = await loadMessages();

  if (messages === null) {
    return (
      <div className="space-y-6">
        <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Messages</h1>
        <div role="alert" className="rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
          <p className="font-bold">The messages table does not exist on this database yet.</p>
          <p className="mt-2">
            Run <code className="rounded bg-white px-1.5 py-0.5">npx prisma db push</code> once against this database.
            It only adds the new table; posts and tags are not changed. Until then, the contact form shows visitors an
            error.
          </p>
        </div>
      </div>
    );
  }

  const unread = messages.filter((message) => !message.read).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Messages</h1>
        <p className="mt-2 font-mono text-foreground/80">
          {messages.length === 0
            ? 'No messages yet. Messages sent from the contact page appear here.'
            : `${messages.length} ${messages.length === 1 ? 'message' : 'messages'}, ${unread} unread.`}
        </p>
      </div>

      <ul className="space-y-4">
        {messages.map((message) => (
          <li
            key={message.id}
            className={`rounded-lg border-2 border-foreground p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
              message.read ? 'bg-white' : 'bg-amber-50'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-serif text-xl font-bold break-words">
                  {!message.read ? (
                    <span className="mr-2 inline-block rounded-sm border-2 border-foreground bg-amber-300 px-1.5 align-middle font-mono text-xs">
                      New
                    </span>
                  ) : null}
                  {message.name}
                </p>
                <p className="mt-1 font-mono text-sm break-all text-foreground/80">
                  <a
                    href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${contactTopicLabel(message.topic)}`)}`}
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    {message.email}
                  </a>
                </p>
              </div>
              <div className="text-right font-mono text-sm text-foreground/80">
                <p className="font-bold text-foreground">{contactTopicLabel(message.topic)}</p>
                <time dateTime={message.createdAt.toISOString()}>{dateFormat.format(message.createdAt)}</time>
              </div>
            </div>
            <p className="mt-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">{message.message}</p>
            <div className="mt-4 border-t-2 border-foreground/20 pt-4">
              <MessageActions messageId={message.id} read={message.read} senderName={message.name} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
