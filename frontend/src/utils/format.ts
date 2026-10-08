export const toLocalInput = (iso: string) => (iso ? iso.slice(0, 16) : '');

export const toIso = (local: string) => (local ? new Date(local).toISOString() : '');

export const formatVnd = (n: number | bigint) => new Intl.NumberFormat('vi-VN').format(n);

export const formatDisplay = (local: string) =>
  local
    ? new Date(local).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const formatShortMoney = (n: number) => {
  if (!n) return '';
  if (n >= 1e9) {
    return `= ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n / 1e9)} billion`;
  }
  if (n >= 1e6) {
    return `= ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n / 1e6)} million`;
  }
  return `= ${new Intl.NumberFormat('en-US').format(n)} ₫`;
};
