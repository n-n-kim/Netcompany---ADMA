import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  exportFinancialReport,
  useFinancialReport,
  type ForecastStatus,
  type ReportQuery,
} from '@/features/reports';
import { useTargetedFiscalYear } from '@/features/fiscal-year/hooks/useTargetedFiscalYear';
import { useAuthStore } from '@/stores/useAuthStore';
import { formatVnd } from '@/utils/format';

export default function ReportsPage() {
  const role = useAuthStore((state) => state.user?.roleName);
  const { targetedFiscalYear, setTargetedFiscalYear } = useTargetedFiscalYear();
  const [clubId, setClubId] = useState('');
  const [exporting, setExporting] = useState(false);
  const query = useMemo<ReportQuery>(
    () => ({
      fiscalYear: targetedFiscalYear ?? undefined,
      clubId: clubId || undefined,
    }),
    [targetedFiscalYear, clubId],
  );
  const report = useFinancialReport(query);
  const data = report.data;

  useEffect(() => {
    if (!targetedFiscalYear && data?.fiscalYear.year) {
      setTargetedFiscalYear(data.fiscalYear.year);
    }
  }, [data?.fiscalYear.year, setTargetedFiscalYear, targetedFiscalYear]);

  const downloadCsv = async () => {
    setExporting(true);
    try {
      const result = await exportFinancialReport(query);
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.fileName;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  if (report.isLoading) {
    return <PageMessage>Loading report and forecast…</PageMessage>;
  }

  if (report.isError || !data) {
    return (
      <PageMessage tone="error">
        This report could not be loaded. The Reporting module is available to Chairman, Financial Controller and Club Owner.
      </PageMessage>
    );
  }

  const canFilterClub = role === 'CHAIRMAN' || role === 'FINANCIAL_CONTROLLER';
  const chartData = data.timeline.map((row) => ({
    ...row,
    actualCumulative: Number(row.actualCumulative),
    forecastCumulative: Number(row.forecastCumulative),
    plannedCumulative: Number(row.plannedCumulative),
  }));

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-text-muted">Reporting › Financial overview</p>
          <h1 className="mt-1 text-2xl font-bold">Reports &amp; Forecast</h1>
          <p className="mt-1 text-sm text-text-muted">
            FY {data.fiscalYear.year} · approved expenses through {formatDate(data.asOfDate)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canFilterClub && (
            <select
              aria-label="Filter report by club"
              className="h-8 min-w-48 rounded-lg border border-input bg-white px-2.5 text-sm"
              value={clubId}
              onChange={(event) => setClubId(event.target.value)}
            >
              <option value="">All clubs</option>
              {data.scope.availableClubs.map((club) => (
                <option key={club.id} value={club.id}>{club.name}</option>
              ))}
            </select>
          )}
          <Button variant="outline" onClick={() => report.refetch()} disabled={report.isFetching}>
            <RefreshCw className={report.isFetching ? 'animate-spin' : ''} /> Refresh
          </Button>
          <Button onClick={downloadCsv} disabled={exporting}>
            <Download /> {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Approved Budget" value={data.summary.approvedBudget} />
        <Metric label="Actual Spending" value={data.summary.actualSpending} detail={`${data.summary.utilizationPercent}% utilized`} />
        <Metric label="Remaining Budget" value={data.summary.remainingBudget} detail={`${data.summary.pendingInvoices} invoices pending`} />
        <Metric
          label="Forecast at FY End"
          value={data.summary.forecastAmount}
          detail={<ForecastBadge status={data.summary.forecastStatus} />}
          emphasized
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card className="rounded-lg">
          <CardHeader className="border-b">
            <CardTitle>Spending Pace</CardTitle>
            <p className="text-xs text-text-muted">
              Actual approved spending, projected spending and evenly distributed budget pace.
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-72" aria-label="Cumulative spending forecast chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 12, right: 18, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthLabel" tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={compactMoney} tickLine={false} axisLine={false} width={70} />
                  <Tooltip content={<MoneyTooltip />} />
                  <Line type="monotone" dataKey="plannedCumulative" name="Budget pace" stroke="#94a3b8" strokeDasharray="5 4" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="forecastCumulative" name="Forecast" stroke="#d97706" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="actualCumulative" name="Actual" stroke="#164844" dot={{ r: 3 }} strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs text-text-muted">
              Forecast model: linear approved-spend pace over {data.methodology.elapsedDays} of {data.methodology.totalDays} fiscal-year days.
            </p>
          </CardContent>
        </Card>

        <Card className="gap-0 rounded-lg py-0">
          <CardHeader className="border-b px-5 py-4">
            <CardTitle>By Category</CardTitle>
          </CardHeader>
          <CardContent className="max-h-[370px] overflow-auto p-0">
            {data.categories.length ? (
              <table className="w-full text-left text-sm">
                <thead><tr className="header-row"><Th>Category</Th><Th right>Budget</Th><Th right>Spent</Th></tr></thead>
                <tbody>
                  {data.categories.map((row) => (
                    <tr key={row.category} className="border-b">
                      <Td>{row.category}</Td>
                      <MoneyTd value={row.approvedBudget} />
                      <MoneyTd value={row.actualSpending} />
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty>No category data for this period.</Empty>}
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-4">
          <CardTitle>Club Forecast</CardTitle>
          <p className="text-xs text-text-muted">Club Owner sees only the assigned club.</p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {data.clubs.length ? (
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead><tr className="header-row"><Th>Club</Th><Th right>Budget</Th><Th right>Actual</Th><Th right>Remaining</Th><Th right>FY Forecast</Th><Th>Status</Th></tr></thead>
              <tbody>
                {data.clubs.map((club) => (
                  <tr key={club.clubId} className="border-b">
                    <Td><span className="font-semibold">{club.clubName}</span></Td>
                    <MoneyTd value={club.approvedBudget} />
                    <MoneyTd value={club.actualSpending} />
                    <MoneyTd value={club.remainingBudget} />
                    <MoneyTd value={club.forecastAmount} />
                    <Td><ForecastBadge status={club.forecastStatus} /></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <Empty>No approved budget plan is available for this fiscal year.</Empty>}
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-lg py-0">
        <CardHeader className="border-b px-5 py-4"><CardTitle>Monthly Data</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[700px] text-left text-sm">
            <caption className="sr-only">Accessible table for the spending pace chart</caption>
            <thead><tr className="header-row"><Th>Month</Th><Th right>Monthly Actual</Th><Th right>Cumulative Actual</Th><Th right>Forecast</Th><Th right>Budget Pace</Th></tr></thead>
            <tbody>
              {data.timeline.map((row) => (
                <tr key={row.month} className="border-b">
                  <Td>{row.monthLabel}</Td>
                  <MoneyTd value={row.actualAmount} />
                  <MoneyTd value={row.actualCumulative} />
                  <MoneyTd value={row.forecastCumulative} />
                  <MoneyTd value={row.plannedCumulative} />
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value, detail, emphasized = false }: { label: string; value: string; detail?: React.ReactNode; emphasized?: boolean }) {
  return (
    <Card className={emphasized ? 'rounded-lg ring-2 ring-amber-200' : 'rounded-lg'}>
      <CardHeader><CardTitle className="text-xs uppercase tracking-wide text-text-muted">{label}</CardTitle></CardHeader>
      <CardContent>
        <p className="text-financial-lg">{money(value)}</p>
        {detail && <div className="mt-1 text-xs text-text-muted">{detail}</div>}
      </CardContent>
    </Card>
  );
}

function ForecastBadge({ status }: { status: ForecastStatus }) {
  const config = {
    ON_TRACK: ['On track', 'bg-emerald-50 text-emerald-700 ring-emerald-200'],
    AT_RISK: ['At risk', 'bg-amber-50 text-amber-700 ring-amber-200'],
    OVER_BUDGET: ['Over budget', 'bg-red-50 text-red-700 ring-red-200'],
    NO_BUDGET: ['No budget', 'bg-slate-50 text-slate-600 ring-slate-200'],
  }[status];
  return <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ring-1 ${config[1]}`}>{config[0]}</span>;
}

function MoneyTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name?: string; value?: number | string; color?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-white p-3 text-xs shadow-lg">
      <p className="mb-2 font-semibold">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="mt-1" style={{ color: entry.color }}>
          {entry.name}: {money(String(entry.value ?? 0))}
        </p>
      ))}
    </div>
  );
}

function PageMessage({ children, tone = 'normal' }: { children: React.ReactNode; tone?: 'normal' | 'error' }) {
  return <div className={`mx-auto mt-20 max-w-xl rounded-lg border bg-white p-10 text-center text-sm ${tone === 'error' ? 'text-red-700' : 'text-text-muted'}`}>{children}</div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="p-10 text-center text-sm text-text-muted">{children}</p>;
}

function Th({ children, right = false }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-4 py-3 font-semibold ${right ? 'text-right' : ''}`}>{children}</th>;
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3">{children}</td>;
}

function MoneyTd({ value }: { value: string }) {
  return <td className="cell-financial px-4 py-3 text-right">{money(value)}</td>;
}

function money(value: string) {
  return `${formatVnd(Math.round(Number(value)))} VND`;
}

function compactMoney(value: number) {
  if (Math.abs(value) >= 1_000_000_000) return `${Math.round(value / 1_000_000_000)}B`;
  if (Math.abs(value) >= 1_000_000) return `${Math.round(value / 1_000_000)}M`;
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

