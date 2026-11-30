import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PaginationBar } from '@/components/common/kit';
import type { Pagination } from '@/types/planning';
import type { Vendor as VendorDto } from '@/types/planning';
import type { VendorInput } from '../api/planningApi';

const VENDOR_GRID = 'grid-cols-[40px_1.8fr_1.3fr_1.1fr_1.6fr_1.8fr_96px]';

const EMPTY = { name: '', contactName: '', phone: '', email: '', note: '' };

const inputClass =
  'w-full bg-white rounded border border-[#CBD5E0] px-2.5 py-1.5 text-[12px] text-[#181c1e] focus:outline-none focus:border-[#103633] focus:ring-1 focus:ring-[#103633]';

/**
 * The vendor list of the whole system. Event budget items and annual purchases pick their vendor from here.
 */
export function VendorsTab({
  vendors,
  canAdd,
  canChange,
  onCreate,
  onUpdate,
  onDelete,
  pagination,
  onPageChange,
}: {
  vendors: VendorDto[];
  /** may add a vendor (club owner, board) */
  canAdd: boolean;
  /** may edit / delete this vendor (who added it, or the Chairman) */
  canChange: (vendor: VendorDto) => boolean;
  onCreate: (body: VendorInput) => Promise<boolean>;
  onUpdate: (id: string, body: VendorInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  /** the page shown (the list is paged on the server) */
  pagination?: Pagination;
  onPageChange?: (page: number) => void;
}) {
  // `null` = no form open, 'new' = adding, otherwise the id of the vendor being edited
  const [formFor, setFormFor] = useState<'new' | string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [isSaving, setIsSaving] = useState(false);
  // the list arrives already paged from the server
  const pageRows = vendors;
  const offset = pagination ? (pagination.page - 1) * pagination.limit : 0;

  const open = (target: 'new' | VendorDto) => {
    setForm(
      target === 'new'
        ? EMPTY
        : {
            name: target.name,
            contactName: target.contactName ?? '',
            phone: target.phone ?? '',
            email: target.email ?? '',
            note: target.note ?? '',
          },
    );
    setFormFor(target === 'new' ? 'new' : target.id);
  };

  const submit = async () => {
    if (!form.name.trim() || isSaving) return;
    const body: VendorInput = {
      name: form.name.trim(),
      contactName: form.contactName.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      note: form.note.trim() || null,
    };
    setIsSaving(true);
    const ok = formFor === 'new' ? await onCreate(body) : await onUpdate(formFor!, body);
    setIsSaving(false);
    if (ok) setFormFor(null);
  };

  const formRow = (
    <div
      className={`grid ${VENDOR_GRID} gap-2 px-4 py-3 bg-[#F0F7F6] border-y-2 border-[#103633]/30 items-center text-[12px]`}
    >
      <div className="font-mono text-[11px] text-[#103633] font-bold">
        {formFor === 'new' ? String(vendors.length + 1).padStart(2, '0') : '·'}
      </div>
      <input
        autoFocus
        className={inputClass}
        placeholder="Vendor name *"
        value={form.name}
        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
      />
      <input
        className={inputClass}
        placeholder="Contact person"
        value={form.contactName}
        onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
      />
      <input
        className={inputClass}
        placeholder="Phone"
        value={form.phone}
        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
      />
      <input
        type="email"
        className={inputClass}
        placeholder="Email"
        value={form.email}
        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
      />
      <input
        className={inputClass}
        placeholder="Note"
        value={form.note}
        onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
      />
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => setFormFor(null)}
          className="p-1 rounded text-[#718096] hover:text-[#181c1e] hover:bg-white"
          title="Cancel"
        >
          <X size={14} />
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!form.name.trim() || isSaving}
          className={cn(
            'flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white rounded transition-colors',
            form.name.trim() && !isSaving ? 'bg-[#103633] hover:bg-[#164844]' : 'bg-[#A0AEC0] cursor-not-allowed',
          )}
        >
          <Check size={12} strokeWidth={2.5} />
          Save
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-lg border border-[#EDF2F7] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#EDF2F7]">
        <h2 className="text-[13px] font-bold tracking-widest uppercase text-text-primary">Vendors</h2>
        <span className="text-[11px] text-text-muted">
          Shared by every club. Budget items and annual purchases pick their vendor from this list.
        </span>
      </div>

      <div
        className={`grid ${VENDOR_GRID} gap-2 px-4 py-2.5 bg-white border-b border-[#EDF2F7] text-[#718096] text-[10px] font-bold uppercase tracking-wider items-center`}
      >
        <div>#</div>
        <div>Vendor name</div>
        <div>Contact person</div>
        <div>Phone</div>
        <div>Email address</div>
        <div>Note</div>
        <div className="text-right">Actions</div>
      </div>

      <div className="divide-y divide-[#F1F5F5]">
        {pageRows.map((vendor, idx) =>
          formFor === vendor.id ? (
            <div key={vendor.id}>{formRow}</div>
          ) : (
            <div
              key={vendor.id}
              className={`grid ${VENDOR_GRID} gap-2 px-4 py-3 items-center group hover:bg-[#F9FCFC] transition-colors bg-white text-[12px] text-[#181c1e]`}
            >
              <div className="font-mono text-[11px] text-[#718096]">{String(offset + idx + 1).padStart(2, '0')}</div>
              <div className="font-bold text-[13px] pr-2">{vendor.name}</div>
              <div className="text-[#4A5568]">{vendor.contactName || '—'}</div>
              <div className="text-[#4A5568]">{vendor.phone || '—'}</div>
              <div className="text-[#4A5568] truncate" title={vendor.email ?? undefined}>
                {vendor.email || '—'}
              </div>
              <div className="text-[#4A5568] pr-2">{vendor.note || '—'}</div>
              <div className="flex items-center justify-end gap-1">
                {canChange(vendor) && (
                  <>
                    <button
                      type="button"
                      onClick={() => open(vendor)}
                      className="p-1.5 rounded text-[#718096] hover:text-[#103633] hover:bg-[#EEF5F4]"
                      title="Edit vendor"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(vendor.id)}
                      className="p-1.5 rounded text-[#A0AEC0] hover:text-red-500 hover:bg-red-50"
                      title="Delete vendor"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ),
        )}

        {vendors.length === 0 && formFor !== 'new' && (
          <div className="py-8 text-center text-[12px] text-[#A0AEC0] italic bg-[#FAFCFC]">
            No vendors yet. Click &quot;Add vendor&quot; below to add one.
          </div>
        )}
      </div>

      {pagination && onPageChange && pagination.total > 0 && <PaginationBar pagination={pagination} noun="vendors" onPageChange={onPageChange} />}

      {formFor === 'new' && formRow}

      {canAdd && formFor !== 'new' && (
        <div className="px-4 py-2.5 bg-white border-t border-[#F0F4F4]">
          <button
            type="button"
            id="add-vendor-btn"
            onClick={() => open('new')}
            className="flex items-center gap-1.5 text-[12px] font-semibold text-[#103633] hover:text-[#164844] transition-colors group"
          >
            <span className="w-5 h-5 rounded flex items-center justify-center border border-[#103633] group-hover:bg-[#103633] group-hover:text-white transition-colors">
              <Plus size={11} />
            </span>
             Add vendor
          </button>
        </div>
      )}
    </div>
  );
}
