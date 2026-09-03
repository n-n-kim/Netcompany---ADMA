import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { PageHeader, Button, Card, Avatar } from '../../components/ui';

export default function EventThread() {
  const { eventId, threadId } = useParams();
  const { state } = useApp();
  const navigate = useNavigate();
  const [comment, setComment] = useState('');
  const [localComments, setLocalComments] = useState<{ author: string; body: string; timestamp: string }[]>([]);

  const ev = state.events.find(e => e.id === eventId);
  const thread = ev?.threads.find(t => t.id === threadId);

  const allComments = [...(thread?.comments ?? []), ...localComments];

  const post = () => {
    if (!comment.trim()) return;
    setLocalComments(prev => [...prev, { author: 'Sarah Lee', body: comment, timestamp: '18 Aug 2026, now' }]);
    setComment('');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Events', href: '/events' }, { label: ev?.name ?? '', href: `/events/${eventId}` }, { label: 'Communication' }]}
        title={thread?.title ?? 'Discussion Thread'}
        subtitle={`${ev?.name} · Created by ${thread?.createdBy ?? ''} · ${thread?.createdAt ?? ''}`}
        action={<Button variant="secondary" onClick={() => navigate(`/events/${eventId}`)}>← Back to Event</Button>}
      />

      <div className="grid grid-cols-3 gap-5">
        {/* Thread list */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">All Threads</p>
          {ev?.threads.map(th => (
            <button
              key={th.id}
              onClick={() => navigate(`/events/${eventId}/threads/${th.id}`)}
              className={`w-full text-left p-3 rounded border transition-colors ${th.id === threadId ? 'border-blue-300 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <p className="text-sm font-medium text-slate-800">{th.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{th.comments.length} comments · {th.createdAt}</p>
            </button>
          ))}
        </div>

        {/* Thread content */}
        <div className="col-span-2">
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
              <p className="text-sm font-semibold text-slate-800">{thread?.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">Created by {thread?.createdBy} · {thread?.createdAt}</p>
            </div>

            {/* Comments */}
            <div className="p-5 space-y-5">
              {allComments.map((c, i) => (
                <div key={i} className="flex gap-3">
                  <Avatar name={c.author} size="md" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-slate-800">{c.author}</span>
                      <span className="text-xs text-slate-400">{c.timestamp}</span>
                    </div>
                    <div className="bg-gray-50 rounded p-3 text-sm text-slate-700">
                      {c.body}
                    </div>
                    <button className="text-xs text-blue-600 hover:underline mt-1">Reply</button>
                  </div>
                </div>
              ))}
            </div>

            {/* Reply */}
            <div className="px-5 pb-5 border-t border-gray-100 pt-4">
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Add Comment</p>
              <textarea
                value={comment}
                onChange={e => setComment(e.target.value)}
                className="w-full border border-gray-300 rounded p-3 text-sm resize-none h-24 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Write a comment..."
              />
              <div className="flex justify-end mt-2">
                <Button variant="primary" onClick={post} disabled={!comment.trim()}>Send Message</Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
