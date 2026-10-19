import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useClubExpenseSummaries, useExpenses, useExpenseReport, useExpenseSummary, useUnplannedExpenses } from '@/features/expenses';
import { formatVnd } from '@/utils/format';
import { Download, Printer } from 'lucide-react';

export default function ExpenseReportPage() {
  const summary = useExpenseSummary();
  const clubs = useClubExpenseSummaries();
  const invoices = useExpenses({ status: 'APPROVED', page: 1, limit: 100 });
  const unplanned = useUnplannedExpenses('APPROVED');
  const report = useExpenseReport();
  const rows = clubs.data ?? [];
  const maximum = Math.max(1, ...rows.map((club) => Math.max(Number(club.approvedAmount), Number(club.actualSpending))));

  const exportCsv = () => {
    const header = ['Club', 'Approved Amount', 'Actual Spending', 'Pending Review Amount', 'Unplanned Spending'];
    const csv = [header, ...rows.map((club) => [club.clubName, club.approvedAmount, club.actualSpending, club.pendingAmount, club.unplannedSpending])]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'adma-expense-report.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5 print:max-w-none">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-text-muted">Expense Tracking › Reports</p><h1 className="mt-1 text-2xl font-bold">Expense Report</h1><p className="mt-1 text-sm text-text-muted">Read-only reporting for Approved Amount, Actual Spending, Pending Review and Unplanned Spending.</p></div><div className="flex gap-2 print:hidden"><Button variant="outline" onClick={exportCsv}><Download /> Export CSV</Button><Button variant="outline" onClick={() => window.print()}><Printer /> Export PDF / Print</Button></div></div>
      <div className="grid gap-4 md:grid-cols-4"><ReportMetric label="Approved Amount" value={summary.data?.approvedAmount} /><ReportMetric label="Actual Spending" value={summary.data?.actualSpending} /><ReportMetric label="Pending Review Amount" value={summary.data?.pendingAmount} /><ReportMetric label="Unplanned Spending" value={summary.data?.unplannedSpending} /></div>
      <Card className="rounded-lg"><CardHeader><CardTitle>Spending by Club</CardTitle></CardHeader><CardContent>
        <div className="space-y-4" aria-hidden="true">{rows.map((club) => <div key={club.clubId}><div className="mb-1 flex justify-between text-xs"><span className="font-semibold">{club.clubName}</span><span>{formatVnd(Number(club.actualSpending))} VND Actual Spending</span></div><div className="relative h-7 rounded bg-slate-100"><div className="absolute inset-y-0 left-0 rounded bg-blue-200" style={{ width: `${Number(club.approvedAmount) / maximum * 100}%` }} /><div className="absolute inset-y-1 left-0 rounded bg-pine-700" style={{ width: `${Number(club.actualSpending) / maximum * 100}%` }} /></div></div>)}</div>
        <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><caption className="sr-only">Accessible table representation of spending by club</caption><thead><tr className="header-row"><Th>Club</Th><Th>Approved Amount</Th><Th>Actual Spending</Th><Th>Pending Review</Th><Th>Unplanned Spending</Th></tr></thead><tbody>{rows.map((club) => <tr key={club.clubId} className="border-b"><Td>{club.clubName}</Td><Money value={club.approvedAmount} /><Money value={club.actualSpending} /><Money value={club.pendingAmount} /><Money value={club.unplannedSpending} /></tr>)}</tbody></table></div>
      </CardContent></Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="gap-0 rounded-lg py-0"><CardHeader className="border-b px-5 py-4"><CardTitle>Spending by Budget Category</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><table className="w-full text-left text-sm"><thead><tr className="header-row"><Th>Category</Th><Th>Approved Amount</Th><Th>Actual Spending</Th></tr></thead><tbody>{(report.data?.categories ?? []).map((row) => <tr key={row.category} className="border-b"><Td>{row.category}</Td><Money value={row.approvedAmount} /><Money value={row.actualSpending} /></tr>)}</tbody></table></CardContent></Card>
        <Card className="gap-0 rounded-lg py-0"><CardHeader className="border-b px-5 py-4"><CardTitle>Spending by Budget Plan Item</CardTitle></CardHeader><CardContent className="max-h-96 overflow-auto p-0"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr className="header-row"><Th>Club</Th><Th>Budget Plan Item</Th><Th>Category</Th><Th>Approved Amount</Th><Th>Actual Spending</Th></tr></thead><tbody>{(report.data?.budgetItems ?? []).map((row) => <tr key={row.id} className="border-b"><Td>{row.clubName}</Td><Td>{row.name}</Td><Td>{row.category}</Td><Money value={row.approvedAmount} /><Money value={row.actualSpending} /></tr>)}</tbody></table></CardContent></Card>
      </div>
      <Card className="gap-0 rounded-lg py-0"><CardHeader className="border-b px-5 py-4"><CardTitle>Approved Invoice List</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="header-row"><Th>Invoice Number</Th><Th>Club</Th><Th>Vendor</Th><Th>Invoice Date</Th><Th>Submitted By</Th><Th>Actual Spending</Th><Th>Reviewed By</Th></tr></thead><tbody>{(invoices.data?.data.invoices ?? []).map((invoice) => <tr key={invoice.id} className="border-b"><Td>{invoice.invoiceNumber}</Td><Td>{invoice.clubName}</Td><Td>{invoice.vendorName}</Td><Td>{invoice.invoiceDate}</Td><Td>{invoice.submittedByName}</Td><Money value={invoice.total} /><Td>{invoice.reviewedByName ?? '—'}</Td></tr>)}</tbody></table></CardContent></Card>
      <Card className="gap-0 rounded-lg py-0"><CardHeader className="border-b px-5 py-4"><CardTitle>Approved Unplanned Spending</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0">{unplanned.data?.length ? <table className="w-full min-w-[800px] text-left text-sm"><thead><tr className="header-row"><Th>Club</Th><Th>Invoice</Th><Th>Item</Th><Th>Category</Th><Th>Actual Spending</Th></tr></thead><tbody>{unplanned.data.map((item) => <tr key={item.id} className="border-b"><Td>{item.clubName}</Td><Td>{item.invoiceNumber}</Td><Td>{item.description}</Td><Td>{item.category}</Td><Money value={item.actualAmount} /></tr>)}</tbody></table> : <p className="p-10 text-center text-sm text-text-muted">No approved unplanned expenses were found.</p>}</CardContent></Card>
    </div>
  );
}

function ReportMetric({ label, value = '0' }: { label: string; value?: string }) { return <Card className="rounded-lg"><CardHeader><CardTitle className="text-xs uppercase tracking-wide text-text-muted">{label}</CardTitle></CardHeader><CardContent><p className="text-financial-lg">{formatVnd(Number(value))} VND</p></CardContent></Card>; }
function Th({ children }: { children: React.ReactNode }) { return <th className="px-4 py-3 font-semibold">{children}</th>; }
function Td({ children }: { children: React.ReactNode }) { return <td className="px-4 py-3">{children ?? '—'}</td>; }
function Money({ value }: { value: string }) { return <td className="cell-financial px-4 py-3">{formatVnd(Number(value))} VND</td>; }
