import { type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, useState, useEffect, useRef } from 'react';

// ─── Badge ───────────────────────────────────────────────────────────────────
type BadgeVariant =
  | 'Draft' | 'Open' | 'Closed' | 'Submitted' | 'Pending' | 'In Review'
  | 'Changes Requested' | 'Approved' | 'Rejected' | 'Active' | 'Inactive'
  | 'Completed' | 'Cancelled' | 'On Track' | 'Warning' | 'Over Budget'
  | 'Planned' | 'Unplanned' | 'In Progress' | 'Published' | 'Pending Review'
  | 'Within Budget' | 'Exceeds Budget';

const BADGE_STYLES: Record<string, string> = {
  'Draft': 'bg-gray-100 text-gray-600 border-gray-200',
  'Open': 'bg-blue-50 text-blue-700 border-blue-200',
  'Closed': 'bg-gray-100 text-gray-600 border-gray-200',
  'Submitted': 'bg-blue-50 text-blue-700 border-blue-200',
  'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Review': 'bg-amber-50 text-amber-700 border-amber-200',
  'In Review': 'bg-blue-50 text-blue-700 border-blue-200',
  'Changes Requested': 'bg-orange-50 text-orange-700 border-orange-200',
  'Approved': 'bg-green-50 text-green-700 border-green-200',
  'Rejected': 'bg-red-50 text-red-700 border-red-200',
  'Active': 'bg-green-50 text-green-700 border-green-200',
  'Inactive': 'bg-gray-100 text-gray-500 border-gray-200',
  'Completed': 'bg-green-50 text-green-700 border-green-200',
  'Cancelled': 'bg-red-50 text-red-600 border-red-200',
  'On Track': 'bg-green-50 text-green-700 border-green-200',
  'Warning': 'bg-amber-50 text-amber-700 border-amber-200',
  'Over Budget': 'bg-red-50 text-red-700 border-red-200',
  'Planned': 'bg-blue-50 text-blue-600 border-blue-200',
  'Unplanned': 'bg-purple-50 text-purple-700 border-purple-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'Published': 'bg-green-50 text-green-700 border-green-200',
  'Within Budget': 'bg-green-50 text-green-700 border-green-200',
  'Exceeds Budget': 'bg-red-50 text-red-600 border-red-200',
};

export function Badge({ status, className = '' }: { status: string; className?: string }) {
  const style = BADGE_STYLES[status] ?? 'bg-gray-100 text-gray-600 border-gray-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${style} ${className}`}>
      {status}
    </span>
  );
}

// ─── Button ───────────────────────────────────────────────────────────────────
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'ghost' | 'outline';
  size?: 'sm' | 'md';
  children: ReactNode;
}

const BTN_VARIANTS = {
  primary: 'bg-blue-600 text-white hover:bg-blue-700 border-blue-600',
  secondary: 'bg-white text-slate-700 hover:bg-gray-50 border-gray-300',
  destructive: 'bg-white text-red-600 hover:bg-red-50 border-red-300',
  ghost: 'bg-transparent text-blue-600 hover:bg-blue-50 border-transparent',
  outline: 'bg-white text-slate-700 hover:bg-gray-50 border-gray-300',
};

export function Button({ variant = 'secondary', size = 'md', children, className = '', disabled, ...props }: BtnProps) {
  const base = 'inline-flex items-center gap-2 font-medium rounded border transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed';
  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs h-8' : 'px-4 py-2 text-sm h-10';
  const variantClass = disabled ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : BTN_VARIANTS[variant];
  return (
    <button className={`${base} ${sizeClass} ${variantClass} ${className}`} disabled={disabled} {...props}>
      {children}
    </button>
  );
}

// ─── Input ────────────────────────────────────────────────────────────────────
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, className = '', id, ...props }: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1">
      {label && <label htmlFor={inputId} className="text-xs font-medium text-slate-600 uppercase tracking-wide">{label}</label>}
      <input
        id={inputId}
        className={`h-10 px-3 border rounded text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${error ? 'border-red-400' : 'border-gray-300'} ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><span>⚠</span>{error}</p>}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

// ─── Select ───────────────────────────────────────────────────────────────────
interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export function Select({ label, error, options, placeholder, className = '', id, ...props }: SelectProps) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1">
      {label && <label htmlFor={selectId} className="text-xs font-medium text-slate-600 uppercase tracking-wide">{label}</label>}
      <select
        id={selectId}
        className={`h-10 px-3 border rounded text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white ${error ? 'border-red-400' : 'border-gray-300'} ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><span>⚠</span>{error}</p>}
    </div>
  );
}

// ─── Textarea ─────────────────────────────────────────────────────────────────
interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, className = '', id, ...props }: TextareaProps) {
  const taId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1">
      {label && <label htmlFor={taId} className="text-xs font-medium text-slate-600 uppercase tracking-wide">{label}</label>}
      <textarea
        id={taId}
        className={`px-3 py-2 border rounded text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-y min-h-[80px] ${error ? 'border-red-400' : 'border-gray-300'} ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><span>⚠</span>{error}</p>}
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white border border-gray-200 rounded ${className}`}>{children}</div>;
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────
interface KpiProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string;
  icon?: ReactNode;
  highlight?: 'danger' | 'warning' | 'success';
}

export function KpiCard({ label, value, sub, highlight }: KpiProps) {
  const highlightClass = highlight === 'danger' ? 'border-l-2 border-l-red-400' : highlight === 'warning' ? 'border-l-2 border-l-amber-400' : highlight === 'success' ? 'border-l-2 border-l-emerald-500' : '';
  return (
    <Card className={`px-4 py-3.5 ${highlightClass}`}>
      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-xl font-semibold text-slate-800 leading-tight">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </Card>
  );
}

// ─── Table ────────────────────────────────────────────────────────────────────
export function Table({ headers, children, className = '' }: { headers: string[]; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            {headers.map(h => (
              <th key={h} className="text-left px-4 py-2.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap bg-gray-50">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <tr className={`hover:bg-slate-50 transition-colors ${onClick ? 'cursor-pointer' : ''} ${className}`} onClick={onClick}>{children}</tr>;
}

export function Td({ children, className = '', colSpan }: { children: ReactNode; className?: string; colSpan?: number }) {
  return <td className={`px-4 py-2.5 text-slate-700 text-sm ${className}`} colSpan={colSpan}>{children}</td>;
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export function Pagination({ page, total, perPage, onChange }: { page: number; total: number; perPage: number; onChange: (p: number) => void }) {
  const pages = Math.ceil(total / perPage);
  if (pages <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 text-sm">
      <span className="text-slate-500">Showing {from}–{to} of {total}</span>
      <div className="flex gap-1">
        <button className="px-3 py-1.5 border border-gray-300 rounded text-xs hover:bg-gray-50 disabled:opacity-40" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
        {Array.from({ length: Math.min(5, pages) }, (_, i) => {
          const p = i + 1;
          return (
            <button key={p} className={`px-3 py-1.5 border rounded text-xs ${p === page ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`} onClick={() => onChange(p)}>{p}</button>
          );
        })}
        <button className="px-3 py-1.5 border border-gray-300 rounded text-xs hover:bg-gray-50 disabled:opacity-40" disabled={page === pages} onClick={() => onChange(page + 1)}>Next</button>
      </div>
    </div>
  );
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  return (
    <div className="flex border-b border-gray-200 gap-0">
      {tabs.map(tab => (
        <button
          key={tab}
          onClick={() => onChange(tab)}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${active === tab ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-gray-300'}`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: ReactNode;
}

export function Modal({ open, onClose, title, children, size = 'md', footer }: ModalProps) {
  const sizeClass = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className={`relative bg-white rounded-md shadow-xl w-full ${sizeClass} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100">×</button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-gray-200 flex-shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────
interface ConfirmProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'primary', onConfirm, onCancel, children }: ConfirmProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={variant === 'danger' ? 'destructive' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      }
    >
      <p className="text-sm text-slate-700">{message}</p>
      {children}
    </Modal>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
interface ToastItem { id: string; message: string; type: 'success' | 'error' | 'info' }

export function ToastContainer({ toasts, onRemove }: { toasts: ToastItem[]; onRemove: (id: string) => void }) {
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <ToastComponent key={t.id} toast={t} onRemove={onRemove} />
      ))}
    </div>
  );
}

function ToastComponent({ toast, onRemove }: { toast: ToastItem; onRemove: (id: string) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onRemove(toast.id), 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onRemove]);

    const colors = {
    success: 'bg-slate-800 text-white',
    error: 'bg-red-600 text-white',
    info: 'bg-slate-700 text-white',
  };
  const icons = { success: '✓', error: '✕', info: '·' };

  return (
    <div className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded shadow-lg text-sm min-w-[260px] ${colors[toast.type]}`}>
      <span className="font-bold">{icons[toast.type]}</span>
      <span className="flex-1">{toast.message}</span>
      <button onClick={() => onRemove(toast.id)} className="opacity-70 hover:opacity-100 text-lg leading-none">×</button>
    </div>
  );
}

// ─── Alert / Banner ───────────────────────────────────────────────────────────
export function Alert({ type = 'info', children }: { type?: 'info' | 'warning' | 'success' | 'error'; children: ReactNode }) {
  const styles = {
    info: 'bg-slate-50 border-slate-200 text-slate-700',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-700',
  };
  const leftBar = {
    info: 'bg-slate-400',
    warning: 'bg-amber-400',
    success: 'bg-green-500',
    error: 'bg-red-400',
  };
  return (
    <div className={`flex gap-3 items-start px-4 py-3 rounded border text-sm ${styles[type]}`}>
      <span className={`w-0.5 self-stretch rounded-full flex-shrink-0 ${leftBar[type]}`} />
      <div>{children}</div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-10 h-10 rounded border border-gray-200 bg-gray-50 flex items-center justify-center mb-4">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round">
          <rect x="3" y="2" width="12" height="14" rx="1.5" /><path d="M6 7h6M6 10h4" />
        </svg>
      </div>
      <h3 className="text-sm font-medium text-slate-600 mb-1">{title}</h3>
      {description && <p className="text-xs text-slate-400 max-w-xs mb-4">{description}</p>}
      {action}
    </div>
  );
}

// ─── Page Header ──────────────────────────────────────────────────────────────
export function PageHeader({
  breadcrumbs,
  title,
  subtitle,
  action,
}: {
  breadcrumbs?: { label: string; href?: string }[];
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="flex items-center gap-1 text-xs text-slate-500 mb-2">
          {breadcrumbs.map((b, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <span className="text-gray-300">/</span>}
              {b.href ? <a href={b.href} className="hover:text-blue-600 transition-colors">{b.label}</a> : <span>{b.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="flex-shrink-0 flex gap-2">{action}</div>}
      </div>
    </div>
  );
}

// ─── Filter Bar ───────────────────────────────────────────────────────────────
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 mb-4">
      {children}
    </div>
  );
}

// ─── Search Input ─────────────────────────────────────────────────────────────
export function SearchInput({ value, onChange, placeholder = 'Search...' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <circle cx="6" cy="6" r="4" /><path d="M10 10l2.5 2.5" />
      </svg>
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 pl-7 pr-3 border border-gray-300 rounded text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-56 bg-white"
      />
    </div>
  );
}

// ─── Section Title ────────────────────────────────────────────────────────────
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold text-slate-900 mb-3">{children}</h2>;
}

// ─── Drawer ───────────────────────────────────────────────────────────────────
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white w-[480px] max-w-full h-full shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ─── Timeline Entry ───────────────────────────────────────────────────────────
export function TimelineEntry({ icon, title, sub, time, last = false }: { icon?: string; title: string; sub?: string; time: string; last?: boolean }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center flex-shrink-0">
        <div className="w-7 h-7 rounded-full bg-blue-100 border-2 border-blue-400 flex items-center justify-center text-xs text-blue-600">{icon ?? '●'}</div>
        {!last && <div className="w-px flex-1 bg-gray-200 mt-1 mb-1 min-h-4" />}
      </div>
      <div className={`pb-5 ${last ? '' : ''}`}>
        <p className="text-sm font-medium text-slate-800">{title}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
        <p className="text-xs text-slate-400 mt-0.5">{time}</p>
      </div>
    </div>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────
export function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500', 'bg-teal-500'];
  const color = colors[name.charCodeAt(0) % colors.length];
  const sizes = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-10 h-10 text-sm' };
  return (
    <div className={`${sizes[size]} ${color} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0`}>
      {initials}
    </div>
  );
}

// ─── Stats Row ────────────────────────────────────────────────────────────────
export function StatsRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">{children}</div>;
}

// ─── Loading Skeleton ─────────────────────────────────────────────────────────
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`bg-gray-200 animate-pulse rounded ${className}`} />;
}

// ─── File Upload ──────────────────────────────────────────────────────────────
export function FileUpload({ label, accept, onChange }: { label?: string; accept?: string; onChange?: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFileName(f.name);
      onChange?.(f);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">{label}</label>}
      <div
        className="border-2 border-dashed border-gray-300 rounded p-4 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
        onClick={() => ref.current?.click()}
      >
        <input ref={ref} type="file" accept={accept} className="hidden" onChange={handleChange} />
        {fileName ? (
          <p className="text-sm text-blue-600 font-medium">📎 {fileName}</p>
        ) : (
          <>
            <p className="text-sm text-slate-500">Click to upload or drag a file here</p>
            <p className="text-xs text-slate-400 mt-1">{accept ?? 'PDF, JPG, PNG up to 10 MB'}</p>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Approved vs Actual Display ───────────────────────────────────────────────
export function ApprovedVsActual({ approved, actual, label = '' }: { approved: number; actual: number; label?: string }) {
  const pct = approved > 0 ? Math.min((actual / approved) * 100, 130) : 0;
  const over = actual > approved;
  return (
    <div>
      {label && <p className="text-xs text-slate-500 mb-1">{label}</p>}
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600">Approved: {approved.toLocaleString()} VND</span>
        <span className={over ? 'text-red-600 font-semibold' : 'text-slate-600'}>Actual: {actual.toLocaleString()} VND</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${over ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
}
