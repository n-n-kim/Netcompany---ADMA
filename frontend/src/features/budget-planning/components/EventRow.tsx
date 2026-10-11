import { useState } from 'react';
import { ChevronDown, ChevronRight, MapPin, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BudgetEvent, MonthGroup } from '../types';
import { StatusBadge } from './StatusBadge';
import { VndAmount } from './VndAmount';

// ─── Month Group Row ──────────────────────────────────────────────────────────

function MonthGroupRow({ group }: { group: MonthGroup }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div>
      {/* Month header */}
      <div
        className="flex items-center gap-2 px-4 py-2.5 bg-[#F7FAFA] border-b border-[#EDF2F7] cursor-pointer select-none hover:bg-[#EEF5F4] transition-colors"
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
        <span className="text-[11px] text-text-muted ml-1">
          · {group.label}
        </span>
        <span className="ml-auto text-[11px] text-text-muted font-medium">
          Du toán tháng:{' '}
          <span className="text-[#103633] font-bold">
            <VndAmount amount={group.monthlyBudget} size="sm" />
          </span>
        </span>
      </div>

      {/* Sessions */}
      {expanded && (
        <div>
          {/* Column headers */}
          <div className="grid grid-cols-[1fr_100px_100px_120px_60px_80px_60px] gap-0 px-4 py-1.5 bg-[#FAFCFC] border-b border-[#EDF2F7]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Date</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Start</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">End</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Budget</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Items</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Status</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Actions</span>
          </div>

          {group.sessions.map((session, idx) => (
            <div
              key={session.id}
              className={cn(
                'grid grid-cols-[1fr_100px_100px_120px_60px_80px_60px] gap-0 px-4 py-2.5 border-b border-[#F0F4F4] items-center',
                'hover:bg-[#F7FAFA] transition-colors',
                idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFC]',
              )}
            >
              <span className="text-[13px] text-text-primary">{session.date}</span>
              <span className="text-[13px] text-text-secondary font-mono">{session.startTime}</span>
              <span className="text-[13px] text-text-secondary font-mono">{session.endTime}</span>
              <span className="text-right">
                <VndAmount amount={session.budget} size="sm" className="text-text-primary" />
              </span>
              <span className="text-center text-[13px] text-text-secondary">{session.items}</span>
              <span className="flex justify-center">
                <StatusBadge status={session.status} />
              </span>
              <span className="text-right">
                <button className="text-[11px] font-semibold text-[#103633] hover:text-[#164844] hover:underline transition-colors">
                  EDIT
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Event Summary Panel (Fixed Activity) ────────────────────────────────────

function FixedActivityPanel({ event }: { event: BudgetEvent }) {
  const summary = event.summary;
  if (!summary || summary.type !== 'FIXED') return null;

  return (
    <div className="grid grid-cols-[1fr_auto] gap-0 border-b border-[#EDF2F7] bg-[#F7FAFA]">
      {/* Left: stats */}
      <div className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#103633] uppercase tracking-wider">
            <span className="w-4 h-4 rounded-sm bg-[#103633] flex items-center justify-center">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="white">
                <rect x="1" y="1" width="3" height="3"/>
                <rect x="6" y="1" width="3" height="3"/>
                <rect x="1" y="6" width="3" height="3"/>
                <rect x="6" y="6" width="3" height="3"/>
              </svg>
            </span>
            Tổng quan sinh hoạt cố định
          </div>
          <StatusBadge status={summary.status} />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Tần suất &amp; khung giờ
            </p>
            <p className="text-[13px] font-semibold text-text-primary">{summary.frequency}</p>
            <p className="text-[12px] text-text-muted">{summary.timeRange}</p>
          </div>
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Định mức mỗi buổi
            </p>
            <VndAmount amount={summary.budgetPerSession} size="lg" className="text-text-primary block" />
            <p className="text-[12px] text-text-muted mt-0.5">{summary.sessionsPerYear} buổi / năm</p>
          </div>
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Dự trù toàn năm
            </p>
            <VndAmount amount={summary.annualBudget} size="lg" className="text-[#103633] block" />
            <p className="text-[12px] text-text-muted mt-0.5">{summary.sessionsPerYear} buổi / năm</p>
          </div>
        </div>
      </div>

      {/* Right: venue image */}
      {summary.venue && (
        <div className="w-[280px] flex flex-col border-l border-[#EDF2F7] overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <img
              src={summary.venue.imageUrl}
              alt={summary.venue.name}
              className="w-full h-full object-cover"
              style={{ maxHeight: '130px' }}
            />
          </div>
          <div className="p-2.5 bg-white">
            <p className="text-[12px] font-semibold text-text-primary leading-tight">{summary.venue.name}</p>
            <p className="text-[11px] text-text-muted flex items-start gap-1 mt-1 leading-snug">
              <MapPin size={10} className="shrink-0 mt-0.5 text-text-muted" />
              {summary.venue.address}
            </p>
            <button className="mt-1.5 p-1 rounded hover:bg-[#EEF5F4] transition-colors text-text-muted hover:text-[#103633]">
              <Pencil size={11} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Event Summary Panel (Tournament) ────────────────────────────────────────

function TournamentPanel({ event }: { event: BudgetEvent }) {
  const summary = event.summary;
  if (!summary || summary.type !== 'TOURNAMENT') return null;

  return (
    <div className="grid grid-cols-[1fr_auto] gap-0 border-b border-[#EDF2F7] bg-[#F7FAFA]">
      {/* Left: stats */}
      <div className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#103633] uppercase tracking-wider">
            <MapPin size={12} className="text-[#103633]" />
            Tổng quan giải đấu
          </div>
          <StatusBadge status={summary.status} />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Thời gian &amp; quy mô
            </p>
            <p className="text-[13px] font-semibold text-text-primary">{summary.duration}</p>
            <p className="text-[12px] text-text-muted">{summary.categories} hạng mục thi đấu</p>
          </div>
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Định mức theo ngày
            </p>
            <VndAmount amount={summary.budgetPerDay} size="lg" className="text-text-primary block" />
            <p className="text-[12px] text-text-muted mt-0.5">Chi phí sân &amp; vận hành / ngày</p>
          </div>
          <div>
            <p className="text-[10px] text-text-muted font-medium uppercase tracking-wider mb-1">
              Tổng du toán giải
            </p>
            <VndAmount amount={summary.annualBudget} size="lg" className="text-[#103633] block" />
            <p className="text-[12px] text-text-muted mt-0.5">{summary.categories} hạng mục chi phí</p>
          </div>
        </div>
      </div>

      {/* Right: venue image */}
      {summary.venue && (
        <div className="w-[280px] flex flex-col border-l border-[#EDF2F7] overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <img
              src={summary.venue.imageUrl}
              alt={summary.venue.name}
              className="w-full h-full object-cover grayscale-[30%]"
              style={{ maxHeight: '130px' }}
            />
          </div>
          <div className="p-2.5 bg-white">
            <p className="text-[12px] font-semibold text-text-primary leading-tight">{summary.venue.name}</p>
            <p className="text-[11px] text-text-muted flex items-start gap-1 mt-1 leading-snug">
              <MapPin size={10} className="shrink-0 mt-0.5 text-text-muted" />
              {summary.venue.address}
            </p>
            <button className="mt-1.5 p-1 rounded hover:bg-[#EEF5F4] transition-colors text-text-muted hover:text-[#103633]">
              <Pencil size={11} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Event Row ────────────────────────────────────────────────────────────────

export function EventRow({ event }: { event: BudgetEvent }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-b border-[#EDF2F7] last:border-b-0">
      {/* Main event row */}
      <div
        className={cn(
          'grid grid-cols-[32px_1fr_160px_140px_80px_60px_60px] gap-0 px-4 py-3 items-center cursor-pointer',
          'hover:bg-[#F7FAFA] transition-colors',
          expanded && 'bg-[#F7FAFA]',
        )}
        onClick={() => setExpanded((v) => !v)}
      >
        {/* Expand toggle */}
        <span className="flex items-center">
          <ChevronDown
            size={16}
            className={cn(
              'text-text-muted transition-transform duration-200',
              !expanded && '-rotate-90',
            )}
          />
        </span>

        {/* Event name */}
        <div>
          <p className="text-[14px] font-semibold text-text-primary">{event.name}</p>
          {event.category && (
            <p className="text-[12px] text-[#0070BB] mt-0.5">{event.category}</p>
          )}
        </div>

        {/* Frequency */}
        <span className="text-[13px] text-text-secondary">{event.frequencyLabel}</span>

        {/* Dates */}
        <span className="text-[13px] text-text-secondary">
          {event.dateStart} – {event.dateEnd}
        </span>

        {/* Status */}
        <span className="flex items-center">
          <StatusBadge status={event.status} />
        </span>

        {/* Items */}
        <span className="text-[13px] text-text-secondary text-center">{event.items}</span>

        {/* Actions */}
        <span className="text-right" onClick={(e) => e.stopPropagation()}>
          <button className="text-[11px] font-semibold text-[#103633] hover:text-[#164844] hover:underline transition-colors">
            EDIT
          </button>
        </span>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-[#EDF2F7]">
          {/* Summary panel */}
          {event.summary?.type === 'FIXED' && <FixedActivityPanel event={event} />}
          {event.summary?.type === 'TOURNAMENT' && <TournamentPanel event={event} />}

          {/* Month groups */}
          {event.monthGroups.length > 0 && (
            <div>
              {event.monthGroups.map((group) => (
                <MonthGroupRow key={group.month} group={group} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
