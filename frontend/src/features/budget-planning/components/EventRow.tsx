import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronDown, MapPin, Pencil, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BudgetEvent, MonthGroup } from '../types';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';

// Expand | Name | Frequency | Start date | End date | Total budget | Actions
export const EVENT_GRID = 'grid-cols-[32px_1fr_160px_110px_110px_150px_60px]';

// ─── Month Group Row ──────────────────────────────────────────────────────────

// Date | Start | End | Items | Budget | Edit
const SESSION_GRID = 'grid-cols-[1fr_100px_100px_70px_140px_60px]';

function MonthGroupRow({ group }: { group: MonthGroup }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div>
      {/* Month header */}
      <div
        className="flex items-center gap-2 px-4 py-2.5 bg-[#E2ECEB] border-b border-[#D3E1DF] cursor-pointer select-none hover:bg-[#D8E6E4] transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <ChevronDown
          size={14}
          className={cn(
            'text-text-muted transition-transform duration-200 shrink-0',
            !expanded && '-rotate-90',
          )}
        />
        <span className="text-[11px] font-bold tracking-wider text-text-secondary uppercase">
          {group.month}
        </span>
        <span className="text-[11px] text-text-muted ml-1">· {group.label}</span>
        <span className="ml-auto text-[11px] text-text-muted font-medium">
          Monthly Budget:{' '}
          <span className="text-[#103633] font-bold">
            <VndAmount amount={group.monthlyBudget} size="sm" />
          </span>
        </span>
      </div>

      {/* Sessions */}
      {expanded && (
        <div>
          <div className={`grid ${SESSION_GRID} gap-0 px-4 py-1.5 bg-[#EDF3F2] border-b border-[#D3E1DF]`}>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Date</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Start</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">End</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Items</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Budget</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Edit</span>
          </div>

          {group.sessions.map((session, idx) => (
            <div
              key={session.id}
              className={cn(
                `grid ${SESSION_GRID} gap-0 px-4 py-2.5 border-b border-[#F0F4F4] items-center`,
                'hover:bg-[#F7FAFA] transition-colors',
                idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFC]',
                session.skipped && 'opacity-50',
              )}
            >
              <span className={cn('text-[13px] text-text-primary', session.skipped && 'line-through')}>
                {session.date}
                {session.skipped && (
                  <span className="ml-2 text-[10px] font-semibold uppercase text-text-muted no-underline">
                    Skipped
                  </span>
                )}
              </span>
              <span className="text-[13px] text-text-secondary font-mono">{session.startTime}</span>
              <span className="text-[13px] text-text-secondary font-mono">{session.endTime}</span>
              <span className="text-center text-[13px] text-text-secondary">{session.items}</span>
              <span className="text-right">
                <VndAmount amount={session.budget} size="sm" className="text-text-primary" />
              </span>
              <span className="flex justify-end">
                <button
                  type="button"
                  title="Edit session"
                  className="p-1.5 rounded text-text-muted hover:bg-[#EEF5F4] hover:text-[#103633] transition-colors"
                >
                  <Pencil size={13} />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Small labelled value (same look for every stat) ─────────────────────────

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">{label}</p>
      {children}
    </div>
  );
}

// ─── Event Summary Panel (Fixed Activity) ────────────────────────────────────

function FixedActivityPanel({ event }: { event: BudgetEvent }) {
  const summary = event.summary;
  if (!summary || summary.type !== 'FIXED') return null;

  return (
    <div className="border-b border-[#D3E1DF] bg-[#EAF1F0] p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#103633] uppercase tracking-wider">
          <span className="w-4 h-4 rounded-sm bg-[#103633] flex items-center justify-center">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="white">
              <rect x="1" y="1" width="3" height="3" />
              <rect x="6" y="1" width="3" height="3" />
              <rect x="1" y="6" width="3" height="3" />
              <rect x="6" y="6" width="3" height="3" />
            </svg>
          </span>
          Regular Club Activity Overview
        </div>
        <StatusBadge status={summary.status} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <Stat label="Frequency & Time Slot">
          <p className="text-[13px] font-semibold text-text-primary">{summary.frequency}</p>
          <p className="text-[12px] text-text-muted">{summary.timeRange}</p>
        </Stat>
        <Stat label="Budget per Session">
          <VndAmount amount={summary.budgetPerSession} size="lg" className="text-text-primary block" />
          <p className="text-[12px] text-text-muted mt-0.5">{summary.sessionsPerYear} sessions / year</p>
        </Stat>
        <Stat label="Annual Budget Estimate">
          <VndAmount amount={summary.annualBudget} size="lg" className="text-[#103633] block" />
          <p className="text-[12px] text-text-muted mt-0.5">{summary.sessionsPerYear} sessions / year</p>
        </Stat>
        {summary.venue && (
          <Stat label="Location">
            <p className="text-[13px] font-semibold text-text-primary flex items-start gap-1.5 break-words">
              <MapPin size={13} className="shrink-0 mt-0.5 text-[#103633]" />
              {summary.venue.address || summary.venue.name}
            </p>
          </Stat>
        )}
        {summary.participants != null && (
          <Stat label="Participants">
            <p className="text-[13px] font-semibold text-text-primary flex items-center gap-1.5">
              <Users size={13} className="text-[#103633]" />
              {summary.participants.toLocaleString('vi-VN')}
            </p>
            <p className="text-[12px] text-text-muted">expected per session</p>
          </Stat>
        )}
      </div>
    </div>
  );
}

// ─── Event Summary Panel (Tournament) ────────────────────────────────────────

function TournamentPanel({ event }: { event: BudgetEvent }) {
  const summary = event.summary;
  if (!summary || summary.type !== 'TOURNAMENT') return null;

  return (
    <div className="border-b border-[#D3E1DF] bg-[#EAF1F0] p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#103633] uppercase tracking-wider">
          <MapPin size={12} className="text-[#103633]" />
          Tournament Overview
        </div>
        <StatusBadge status={summary.status} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <Stat label="Duration & Scope">
          <p className="text-[13px] font-semibold text-text-primary">{summary.duration}</p>
          <p className="text-[12px] text-text-muted">{summary.categories} competition categories</p>
        </Stat>
        <Stat label="Daily Budget Rate">
          <VndAmount amount={summary.budgetPerDay} size="lg" className="text-text-primary block" />
          <p className="text-[12px] text-text-muted mt-0.5">Venue &amp; operations fee / day</p>
        </Stat>
        <Stat label="Total Tournament Budget">
          <VndAmount amount={summary.annualBudget} size="lg" className="text-[#103633] block" />
          <p className="text-[12px] text-text-muted mt-0.5">{summary.categories} cost items</p>
        </Stat>
        {summary.venue && (
          <Stat label="Location">
            <p className="text-[13px] font-semibold text-text-primary flex items-start gap-1.5 break-words">
              <MapPin size={13} className="shrink-0 mt-0.5 text-[#103633]" />
              {summary.venue.address || summary.venue.name}
            </p>
          </Stat>
        )}
      </div>
    </div>
  );
}

// ─── Event Row ────────────────────────────────────────────────────────────────

export function EventRow({ event }: { event: BudgetEvent }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-b border-[#EDF2F7] last:border-b-0">
      {/* Main event row */}
      <div
        className={cn(
          `grid ${EVENT_GRID} gap-0 px-4 py-3 items-center cursor-pointer`,
          'hover:bg-[#F7FAFA] transition-colors',
          expanded && 'bg-[#EAF1F0]',
        )}
        onClick={() => setExpanded((v) => !v)}
      >
        {/* Expand toggle */}
        <span className="flex items-center">
          <ChevronDown
            size={16}
            className={cn('text-text-muted transition-transform duration-200', !expanded && '-rotate-90')}
          />
        </span>

        {/* Event name */}
        <div>
          <p className="text-[14px] font-semibold text-text-primary">{event.name}</p>
        </div>

        {/* Frequency */}
        <span className="text-[13px] text-text-secondary">{event.frequencyLabel}</span>

        {/* Start / end date */}
        <span className="text-[13px] text-text-secondary">{event.dateStart}</span>
        <span className="text-[13px] text-text-secondary">{event.dateEnd}</span>

        {/* Total budget of the whole event */}
        <span className="text-right pr-2">
          <VndAmount amount={event.summary?.annualBudget ?? 0} size="sm" className="text-text-primary" />
        </span>

        {/* Actions */}
        <span className="text-right" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/planning/events/${event.id}/edit`)}
            className="text-[11px] font-semibold text-[#103633] hover:text-[#164844] hover:underline transition-colors"
          >
            EDIT
          </button>
        </span>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-[#EDF2F7]">
          {event.summary?.type === 'FIXED' && <FixedActivityPanel event={event} />}
          {event.summary?.type === 'TOURNAMENT' && <TournamentPanel event={event} />}

          {/* Repeating events: sessions grouped by month */}
          {event.monthGroups.length > 0 && (
            <div className="bg-[#EAF1F0] pt-3 pb-4 pl-12 pr-4 flex flex-col gap-2">
              {event.monthGroups.map((group) => (
                <div
                  key={group.month}
                  className="rounded-md border border-[#D3E1DF] bg-white overflow-hidden border-l-4 border-l-[#103633]/40"
                >
                  <MonthGroupRow group={group} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
