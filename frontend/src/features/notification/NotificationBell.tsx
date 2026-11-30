import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount, type AppNotification } from './api';

function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString('en-GB');
}

/** Bell in the header: the account's own notifications; a click opens the page and marks it read. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const unread = useUnreadCount();
  const list = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const count = unread.data ?? 0;

  const openOne = (n: AppNotification) => {
    if (!n.readAt) markRead.mutate(n.id);
    setOpen(false);
    navigate(n.link);
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative flex size-9 items-center justify-center rounded-md border border-border-default text-text-secondary transition-colors hover:border-primary hover:bg-surface-canvas"
      >
        <Bell size={15} />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-priority-high px-1 text-[10px] leading-none font-bold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-[calc(100%+6px)] right-0 z-50 flex max-h-[480px] w-[360px] flex-col overflow-hidden rounded-md border border-border-default bg-white shadow-[0_4px_12px_rgba(16,54,51,0.12),0_1px_3px_rgba(16,54,51,0.08)]">
            <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2.5">
              <span className="text-[13px] font-semibold text-text-primary">Notifications</span>
              {count > 0 && (
                <button
                  type="button"
                  onClick={() => markAll.mutate()}
                  disabled={markAll.isPending}
                  className="text-[12px] font-medium text-[#164844] hover:underline disabled:opacity-50"
                >
                  Mark all as read
                </button>
              )}
            </div>
            <div className="overflow-y-auto">
              {list.isLoading ? (
                <p className="px-3 py-6 text-center text-[12px] text-text-muted">Loading…</p>
              ) : !list.data?.rows.length ? (
                <p className="px-3 py-6 text-center text-[12px] text-text-muted">No notifications</p>
              ) : (
                list.data.rows.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => openOne(n)}
                    className={cn(
                      'flex w-full gap-2.5 border-b border-border-subtle px-3 py-2.5 text-left last:border-b-0 hover:bg-surface-canvas',
                      !n.readAt && 'bg-[#F3F8F7]',
                    )}
                  >
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-[#164844]')} />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-[13px] leading-[18px] text-text-primary', !n.readAt && 'font-semibold')}>
                        {n.title}
                      </span>
                      {n.body && <span className="mt-0.5 block truncate text-[12px] text-text-muted">{n.body}</span>}
                    </span>
                    <span className="shrink-0 text-[11px] text-text-muted">{ago(n.createdAt)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
