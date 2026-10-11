import { useState } from 'react';
import {
  ChevronDown,
  FolderOpen,
  Cpu,
  Wrench,
  Shirt,
  Megaphone,
  Plus,
  MoreHorizontal,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BudgetBreakdown } from '../types';
import { VndAmount } from './VndAmount';

// ─── Icon mapping ─────────────────────────────────────────────────────────────

const ICON_MAP = {
  folder:    <FolderOpen size={14} className="text-[#103633]" />,
  equipment: <Cpu size={14} className="text-[#2B6CB0]" />,
  service:   <Wrench size={14} className="text-[#744210]" />,
  apparel:   <Shirt size={14} className="text-[#553C9A]" />,
  marketing: <Megaphone size={14} className="text-[#C05621]" />,
};

// ─── Vendor chip ──────────────────────────────────────────────────────────────

function VendorChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#EDF2F7] text-[11px] font-medium text-[#4A5568] leading-none whitespace-nowrap">
      <span className="w-3.5 h-3.5 rounded-sm bg-[#CBD5E0] flex items-center justify-center shrink-0">
        <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
          <rect x="1" y="1" width="2" height="2" fill="#718096"/>
          <rect x="5" y="1" width="2" height="2" fill="#718096"/>
          <rect x="1" y="5" width="2" height="2" fill="#718096"/>
          <rect x="5" y="5" width="2" height="2" fill="#718096"/>
        </svg>
      </span>
      {name}
    </span>
  );
}

// ─── BudgetBreakdownSection ───────────────────────────────────────────────────

interface Props {
  breakdown: BudgetBreakdown;
  defaultOpen?: boolean;
}

export function BudgetBreakdownSection({ breakdown, defaultOpen = true }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  const subtotal = breakdown.lineItems.reduce((s, li) => s + li.total, 0);
  const icon = ICON_MAP[breakdown.icon ?? 'folder'] ?? ICON_MAP.folder;

  return (
    <div className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-white">

      {/* ── Section header ── */}
      <div
        className={cn(
          'flex items-center gap-2.5 px-4 py-3 cursor-pointer select-none',
          'hover:bg-[#F7FAFA] transition-colors',
          open && 'border-b border-[#EDF2F7]',
        )}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronDown
          size={15}
          className={cn(
            'text-text-muted transition-transform duration-200 shrink-0',
            !open && '-rotate-90',
          )}
        />

        {/* Icon + name */}
        <span className="flex items-center gap-2 flex-1 min-w-0">
          {icon}
          <span className="text-[12px] font-bold tracking-wider uppercase text-text-primary">
            {breakdown.name}
          </span>
          <span className="text-[11px] text-text-muted font-medium ml-1">
            [{breakdown.lineItems.length} hạng mục]
          </span>
        </span>

        {/* Subtotal */}
        <span className="text-[11px] font-semibold text-text-secondary mr-3 shrink-0">
          SUBTOTAL:{' '}
          <VndAmount amount={subtotal} size="sm" className="text-[#103633]" />
          {' '}VND
        </span>

        {/* Menu */}
        <button
          className="p-1 rounded hover:bg-[#EDF2F7] transition-colors text-text-muted"
          onClick={(e) => { e.stopPropagation(); }}
          title="More options"
        >
          <MoreHorizontal size={15} />
        </button>
      </div>

      {/* ── Line items table ── */}
      {open && (
        <div>
          {/* Column header */}
          <div className="grid grid-cols-[40px_2fr_2fr_1.5fr_80px_80px_110px_110px] gap-0 px-4 py-2 bg-[#FAFCFC] border-b border-[#EDF2F7]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">#</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Title</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Description</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">Vendor</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center leading-tight">
              Depend on<br />Participant
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-center">Qty</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Unit Price</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted text-right">Total</span>
          </div>

          {/* Line item rows */}
          {breakdown.lineItems.map((li, idx) => (
            <div
              key={li.id}
              className={cn(
                'grid grid-cols-[40px_2fr_2fr_1.5fr_80px_80px_110px_110px] gap-0 px-4 py-3 border-b border-[#F0F4F4] items-start',
                'hover:bg-[#F7FAFA] transition-colors group',
                idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFCFC]',
              )}
            >
              {/* Line number */}
              <span className="text-[12px] font-mono font-semibold text-text-muted pt-0.5">
                {String(li.lineNo).padStart(2, '0')}
              </span>

              {/* Title */}
              <div className="pr-3">
                <p className="text-[13px] font-semibold text-text-primary leading-snug">{li.title}</p>
                {li.titleVi && (
                  <p className="text-[11px] text-text-muted mt-0.5 leading-snug">{li.titleVi}</p>
                )}
              </div>

              {/* Description */}
              <div className="pr-3">
                <p className="text-[12px] text-text-secondary leading-snug">{li.description}</p>
              </div>

              {/* Vendor chips */}
              <div className="flex flex-col gap-1 pr-2">
                {(li.vendors ?? []).map((v) => (
                  <VendorChip key={v} name={v} />
                ))}
              </div>

              {/* Depend on participant */}
              <div className="flex justify-center pt-0.5">
                <div
                  className={cn(
                    'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0',
                    li.dependOnParticipant
                      ? 'bg-[#103633] border-[#103633]'
                      : 'bg-white border-[#CBD5E0]',
                  )}
                >
                  {li.dependOnParticipant && (
                    <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
                      <path d="M1 3.5L3.5 6L8 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </div>
              </div>

              {/* Qty */}
              <span className="text-[13px] text-text-secondary text-center font-mono">
                {li.quantity.toLocaleString('vi-VN')}
              </span>

              {/* Unit price */}
              <span className="text-right">
                <VndAmount amount={li.unitPrice} size="sm" className="text-text-secondary" />
              </span>

              {/* Total */}
              <span className="text-right">
                <VndAmount amount={li.total} size="sm" className="text-text-primary font-bold" />
              </span>
            </div>
          ))}

          {/* ── Add line item ── */}
          <div className="px-4 py-2.5 bg-white">
            <button
              className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633] hover:text-[#164844] transition-colors group"
            >
              <span className="w-5 h-5 rounded flex items-center justify-center border border-[#103633] group-hover:bg-[#103633] group-hover:text-white transition-colors">
                <Plus size={11} />
              </span>
              Add line item
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
