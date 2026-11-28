import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyBlock, LoadingBlock } from '@/components/common/kit';
import type { OperationSession } from './api';
import { useAgenda } from './workspace-api';

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '—');
const minutes = (t: string | null) => {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
/** Today and the time now in Vietnam (sessions are in ICT). */
function nowIct() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

type StageState = 'done' | 'current' | 'next';

/** The event's agenda as the run-sheet of this session. */
export function AgendaTab({ eventId, session }: { eventId: string; session: OperationSession }) {
  const agenda = useAgenda(eventId);
  if (agenda.isLoading) return <LoadingBlock label="Loading agenda…" />;
  const items = agenda.data ?? [];
  if (!items.length)
    return (
      <div className="rounded-lg border border-[#EDF2F7] bg-white">
        <EmptyBlock
          title="No agenda yet"
          hint="The agenda is set on the event (Event Info → Agenda) and is the same for every session."
        />
      </div>
    );

  const now = nowIct();
  const isToday = session.occurrenceDate === now.date;
  const nowMin = minutes(now.time)!;
  const stateOf = (start: string | null, end: string | null): StageState => {
    if (session.state === 'COMPLETED' || session.occurrenceDate < now.date) return 'done';
    if (!isToday) return 'next';
    const s = minutes(start);
    const e = minutes(end);
    if (e !== null && nowMin >= e) return 'done';
    if (s !== null && nowMin >= s) return 'current';
    return 'next';
  };
  const states = items.map((a) => stateOf(a.startTime, a.endTime));
  const currentIndex = states.indexOf('current');
  const first = items[0].startTime;
  const last = items[items.length - 1].endTime;

  return (
    <div className="rounded-lg border border-[#EDF2F7] bg-white p-5">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[16px] font-bold text-text-primary">
            Detailed Operational Run-Sheet
          </h3>
          <p className="text-[12px] text-text-muted">
            Schedule covering all {items.length} stage{items.length === 1 ? '' : 's'}
            {first && last && ` from ${hhmm(first)} to ${hhmm(last)}`}
          </p>
        </div>
        {isToday && session.state !== 'CANCELLED' && (
          <span className="rounded border border-[#C6E0DC] bg-[#EEF5F4] px-2.5 py-1 font-mono text-[12px] font-semibold text-[#103633]">
            Current Time: {now.time}
            {currentIndex >= 0 && ` (Stage ${currentIndex + 1})`}
          </span>
        )}
      </div>

      <ol className="relative flex flex-col gap-3">
        <span className="absolute top-3 bottom-3 left-[11px] w-px bg-[#E2E8F0]" />
        {items.map((a, i) => {
          const state = states[i];
          const s = minutes(a.startTime);
          const e = minutes(a.endTime);
          const duration = s !== null && e !== null ? e - s : null;
          return (
            <li key={a.id} className="relative flex gap-4">
              <span
                className={cn(
                  'z-10 mt-3 flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                  state === 'done' && 'bg-[#103633] text-white',
                  state === 'current' && 'border-2 border-[#D69E2E] bg-white text-[#D69E2E]',
                  state === 'next' && 'border border-[#CBD5E0] bg-white text-text-muted',
                )}
              >
                {state === 'done' ? <Check size={13} /> : state === 'current' ? '●' : i + 1}
              </span>
              <div
                className={cn(
                  'flex-1 rounded-md px-4 py-3',
                  state === 'done' && 'bg-[#F1F5F4]',
                  state === 'current' && 'border border-[#FAF089] bg-[#FFFFF0]',
                )}
              >
                <p className="flex flex-wrap items-center gap-2 font-mono text-[13px] font-semibold text-text-primary">
                  {hhmm(a.startTime)} – {hhmm(a.endTime)}
                  {duration !== null && duration > 0 && (
                    <span className="text-text-muted">({duration} mins)</span>
                  )}
                  {state === 'current' && (
                    <span className="rounded bg-[#D69E2E] px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-wider text-white uppercase">
                      In progress
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-text-primary">{a.title}</p>
                {a.description && (
                  <p className="mt-0.5 text-[12px] text-text-secondary">{a.description}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
