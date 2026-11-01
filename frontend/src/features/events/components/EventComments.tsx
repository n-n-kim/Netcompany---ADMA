import { Button } from '@/components/ui/button';
import { MessageSquare, Paperclip, Send } from 'lucide-react';
import { useState } from 'react';
import { eventComments } from '../mock-data';
import type { EventComment } from '../types';

export function EventComments({
  initialComments = eventComments,
}: {
  initialComments?: EventComment[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [message, setMessage] = useState('');

  const postComment = () => {
    const nextMessage = message.trim();
    if (!nextMessage) return;
    setComments((current) => [
      ...current,
      {
        id: `COMMENT-${current.length + 1}`,
        author: 'Linh Nguyen',
        initials: 'LN',
        role: 'CHAIRMAN',
        createdAt: 'Just now',
        message: nextMessage,
      },
    ]);
    setMessage('');
  };

  return (
    <section className="overflow-hidden rounded-lg border border-border-default bg-white shadow-card">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <MessageSquare className="size-4 text-pine-700" />
        <h2 className="text-sm font-semibold text-text-primary">
          Event Comments &amp; Deliberations
        </h2>
        <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
          {comments.length}
        </span>
      </div>
      <div className="space-y-3 p-4">
        {comments.map((comment) => (
          <article key={comment.id} className="flex gap-3">
            <div
              className={`flex size-8 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${comment.role === 'CHAIRMAN' ? 'bg-slate-200 text-slate-700' : 'bg-pine-800 text-white'}`}
            >
              {comment.initials}
            </div>
            <div className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-slate-50/70 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-text-primary">{comment.author}</p>
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-700">
                  {comment.role}
                </span>
                <time className="ml-auto text-[10px] text-text-muted">{comment.createdAt}</time>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-text-secondary">{comment.message}</p>
              {comment.attachment && (
                <button className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-800">
                  <Paperclip className="size-3" /> {comment.attachment}
                </button>
              )}
            </div>
          </article>
        ))}
        <div className="flex gap-2 border-t pt-3">
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            className="min-h-16 flex-1 resize-y rounded-lg border border-input bg-white px-3 py-2 text-xs transition outline-none focus:border-pine-700 focus:ring-2 focus:ring-pine-700/15"
            placeholder="Add a deliberation note…"
          />
          <Button className="self-end" disabled={!message.trim()} onClick={postComment}>
            <Send /> Post
          </Button>
        </div>
      </div>
    </section>
  );
}
