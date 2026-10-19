import { Button } from '@/components/ui/button';
import { formatVnd } from '@/utils/format';
import { Link } from 'react-router';
import type { ExpenseInvoice } from '../types';
import { AllocationBadge, ExpenseStatusBadge } from './ExpenseStatusBadge';

export function InvoiceTable({ invoices, review = false }: { invoices: ExpenseInvoice[]; review?: boolean }) {
  if (!invoices.length) {
    return <div className="px-5 py-12 text-center text-sm text-text-muted">No invoices found.</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-[11px] uppercase tracking-wide text-text-muted">
            <th className="px-4 py-3 font-semibold">Invoice Number</th>
            <th className="px-4 py-3 font-semibold">Club / Vendor</th>
            <th className="px-4 py-3 font-semibold">Invoice Date</th>
            <th className="px-4 py-3 font-semibold">Items</th>
            <th className="px-4 py-3 text-right font-semibold">Total Amount</th>
            <th className="px-4 py-3 font-semibold">Allocation</th>
            <th className="px-4 py-3 font-semibold">Submitted By</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 text-right font-semibold">Action</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id} className="border-b border-border-subtle hover:bg-slate-50/70">
              <td className="px-4 py-3 font-semibold text-text-primary">{invoice.invoiceNumber}</td>
              <td className="px-4 py-3">
                <p className="font-medium">{invoice.clubName ?? '—'}</p>
                <p className="text-xs text-text-muted">{invoice.vendorName}</p>
              </td>
              <td className="px-4 py-3 text-text-secondary">{invoice.invoiceDate}</td>
              <td className="px-4 py-3">{invoice.itemCount}</td>
              <td className="cell-financial px-4 py-3">{formatVnd(Number(invoice.total))} VND</td>
              <td className="px-4 py-3">
                <AllocationBadge unplanned={invoice.unplannedItemCount > 0} />
              </td>
              <td className="px-4 py-3 text-text-secondary">{invoice.submittedByName ?? '—'}</td>
              <td className="px-4 py-3"><ExpenseStatusBadge status={invoice.status} /></td>
              <td className="px-4 py-3 text-right">
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <Link
                      to={review && invoice.status === 'PENDING_REVIEW' ? `/expenses/review/${invoice.id}` : `/expenses/${invoice.id}`}
                    />
                  }
                >
                  {review && invoice.status === 'PENDING_REVIEW' ? 'Review Invoice' : 'View'}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
