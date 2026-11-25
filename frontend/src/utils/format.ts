/** Display helpers (pure). */

export function formatVnd(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number.isFinite(n) ? n : 0);
}

/** 'YYYY-MM-DD' -> '21/03/2027' */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const [y, m, d] = date.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** 'HH:mm:ss' -> 'HH:mm' */
export function formatTime(time: string | null | undefined): string {
  return time ? time.slice(0, 5) : '';
}

export function monthLabel(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function percent(part: number, total: number): number {
  return total ? Math.round((part / total) * 100) : 0;
}

/** Calendar year in Vietnam time. Planning year = this + 1, operation year = this. */
export function currentYearVn(): number {
  return Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(new Date()));
}

export function todayVn(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

export function daysUntil(date: string): number {
  return Math.ceil((Date.parse(date) - Date.parse(todayVn())) / 86_400_000);
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const weekdayLabel = (isoWeekday: number) => WEEKDAYS[isoWeekday - 1] ?? '';

// ─── kept for existing callers ───────────────────────────────────────────────
export const toLocalInput = (iso: string) => (iso ? iso.slice(0, 16) : '');
export const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
export const formatDisplay = (local: string) =>
  local
    ? new Date(local).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
export const formatShortMoney = (n: number) => {
  if (!n) return '';
  if (n >= 1e9) return `= ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n / 1e9)} billion`;
  if (n >= 1e6) return `= ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n / 1e6)} million`;
  return `= ${new Intl.NumberFormat('en-US').format(n)} ₫`;
};
