import type { BudgetPlanStatus } from './types';

export function formatVnd(value: string | number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} VND`;
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function statusLabel(status: BudgetPlanStatus): string {
  return status.replace(/_/g, ' ');
}

export function extractApiError(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'response' in error &&
    (error as { response?: { data?: { message?: string } } }).response?.data?.message
  ) {
    return (error as { response: { data: { message: string } } }).response.data.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}
