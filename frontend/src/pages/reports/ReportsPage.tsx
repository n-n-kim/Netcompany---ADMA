import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Download,
  FileCheck2,
  FilePlus2,
  Gauge,
  Info,
  Loader2,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { Button, Card, EmptyBlock, ErrorBlock, LoadingBlock, PaginationBar, Pill, ProgressBar, Vnd } from '@/components/common/kit';
import { useRole } from '@/features/auth';
import {
  reportApi,
  useGenerateReport,
  useReportingDashboard,
  useReportSnapshots,
  type ReportBreakdownRow,
  type ReportFilters,
  type ReportPeriod,
  type ReportingDashboard,
} from '@/features/reports';
import { apiErrorMessage } from '@/utils/api-error';

const PERIODS: Array<{ value: ReportPeriod; label: string }> = [
  { value: 'ANNUAL', label: 'Full fiscal year' },
  { value: 'Q1', label: 'Quarter 1' },
  { value: 'Q2', label: 'Quarter 2' },
  { value: 'Q3', label: 'Quarter 3' },
  { value: 'Q4', label: 'Quarter 4' },
  ...Array.from({ length: 12 }, (_, index) => ({
    value: `M${String(index + 1).padStart(2, '0')}` as ReportPeriod,
    label: new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2026, index, 1)),
  })),
];

type BreakdownView = 'clubs' | 'events' | 'categories';

export default function ReportsPage() {
  const { role } = useRole();
  const [filters, setFilters] = useState<ReportFilters>({ period: 'ANNUAL' });
  const [breakdown, setBreakdown] = useState<BreakdownView>('events');
  const [breakdownPage, setBreakdownPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const dashboard = useReportingDashboard(filters);
  const effectiveSnapshotFilters = dashboard.data
    ? { fiscalYearId: dashboard.data.filters.fiscalYear.id, clubId: filters.clubId }
    : filters;
  const snapshots = useReportSnapshots(effectiveSnapshotFilters, role !== 'CONTRIBUTOR');
  const generate = useGenerateReport();

  const defaultBreakdown = dashboard.data?.access.defaultBreakdown;
  useEffect(() => {
    if (defaultBreakdown) setBreakdown(defaultBreakdown);
  }, [defaultBreakdown]);

  useEffect(() => {
    setBreakdownPage(1);
  }, [breakdown, filters.fiscalYearId, filters.clubId, filters.period]);

  const selectedFilters = useMemo<ReportFilters>(() => {
    if (!dashboard.data) return filters;
    return {
      fiscalYearId: dashboard.data.filters.fiscalYear.id,
      clubId: dashboard.data.filters.scope.clubId ?? undefined,
      period: dashboard.data.filters.period.period,
    };
  }, [dashboard.data, filters]);

  if (dashboard.isLoading) return <LoadingBlock label="Loading reporting data…" />;
  if (dashboard.isError || !dashboard.data) {
    return <ErrorBlock message={apiErrorMessage(dashboard.error, 'Reporting data could not be loaded.')} onRetry={() => dashboard.refetch()} />;
  }

  const report = dashboard.data;
  const presentation = reportPresentation(report.access.view, report.filters.scope.clubName);
  const rows = report.breakdowns[breakdown];
  const breakdownLimit = 6;
  const breakdownPagination = {
    page: Math.min(breakdownPage, Math.max(1, Math.ceil(rows.length / breakdownLimit))),
    limit: breakdownLimit,
    total: rows.length,
    totalPages: Math.max(1, Math.ceil(rows.length / breakdownLimit)),
  };
  const visibleRows = rows.slice(
    (breakdownPagination.page - 1) * breakdownLimit,
    breakdownPagination.page * breakdownLimit,
  );
  const noData = report.filters.source.planCount === 0;

  const onExport = async () => {
    setExporting(true);
    try {
      await reportApi.exportCsv(selectedFilters);
      toast.success('Report exported as CSV.');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Report export failed.'));
    } finally {
      setExporting(false);
    }
  };

  const onGenerate = () => {
    generate.mutate(
      { ...selectedFilters, fiscalYearId: report.filters.fiscalYear.id },
      {
        onSuccess: (result) =>
          result.status === 'GENERATED'
            ? toast.success('A report snapshot was generated.')
            : toast.warning(result.failureReason ?? 'The report is incomplete.'),
        onError: (error) => toast.error(apiErrorMessage(error, 'Could not generate the report.')),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] text-text-muted">Reporting › {presentation.eyebrow}</p>
          <h1 className="mt-1 text-[24px] font-bold text-text-primary">{presentation.title}</h1>
          <p className="mt-1 text-[13px] text-text-muted">{presentation.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {report.access.canExport && (
            <Button variant="outline" onClick={onExport} disabled={exporting || noData}>
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Export CSV
            </Button>
          )}
          {report.access.canGenerate && (
            <Button onClick={onGenerate} disabled={generate.isPending || noData}>
              {generate.isPending ? <Loader2 size={14} className="animate-spin" /> : <FilePlus2 size={14} />} Generate report
            </Button>
          )}
        </div>
      </header>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <Filter label="Fiscal year">
          <select
            value={filters.fiscalYearId ?? report.filters.fiscalYear.id}
            onChange={(event) => setFilters((current) => ({ ...current, fiscalYearId: event.target.value }))}
            className="min-w-40 rounded-md border border-[#CBD5E0] bg-white px-3 py-2 text-[13px]"
          >
            {report.filters.availableFiscalYears.map((entry) => (
              <option key={entry.id} value={entry.id}>FY {entry.year} · {entry.status}</option>
            ))}
          </select>
        </Filter>
        <Filter label="Reporting period">
          <select
            value={filters.period ?? 'ANNUAL'}
            onChange={(event) => setFilters((current) => ({ ...current, period: event.target.value as ReportPeriod }))}
            className="min-w-44 rounded-md border border-[#CBD5E0] bg-white px-3 py-2 text-[13px]"
          >
            {PERIODS.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </Filter>
        {report.access.canSelectClub && (
          <Filter label="Club scope">
            <select
              value={filters.clubId ?? ''}
              onChange={(event) => setFilters((current) => ({ ...current, clubId: event.target.value || undefined }))}
              className="min-w-52 rounded-md border border-[#CBD5E0] bg-white px-3 py-2 text-[13px]"
            >
              <option value="">All clubs</option>
              {report.filters.availableClubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </Filter>
        )}
        <div className="ml-auto text-right text-[11px] text-text-muted">
          <p>{report.filters.period.label} · {report.filters.scope.clubName ?? 'All clubs'}</p>
          <p>Approved data through {formatDate(report.summary.dataThrough)}</p>
        </div>
      </Card>

      {report.dataQuality.status !== 'COMPLETE' && (
        <div className="flex items-start gap-2 rounded-lg border border-[#FBD38D] bg-[#FFFAF0] px-4 py-3 text-[12px] text-[#9C4221]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>
            <b>{report.dataQuality.status === 'NO_DATA' ? 'No approved reporting source yet.' : 'Some source data needs attention.'}</b>
            {report.dataQuality.warnings.length > 0 && <p className="mt-0.5">{report.dataQuality.warnings[0]}</p>}
          </div>
        </div>
      )}

      <ReportMetrics report={report} />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <Card>
          <div className="border-b border-[#EDF2F7] px-5 py-4">
            <h2 className="text-[16px] font-bold">{presentation.trendTitle}</h2>
            <p className="mt-0.5 text-[12px] text-text-muted">{presentation.trendDescription}</p>
          </div>
          {report.timeline.length ? (
            <div className="h-[300px] px-3 py-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report.timeline} margin={{ top: 6, right: 18, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={compactMoney} tick={{ fontSize: 11, fill: '#718096' }} axisLine={false} tickLine={false} width={52} />
                  <Tooltip formatter={(value) => formatMoney(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="plannedCumulative" name="Planned" stroke="#94A3B8" strokeDasharray="5 5" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="actualCumulative" name="Approved actual" stroke="#164844" strokeWidth={3} dot={{ r: 3 }} />
                  {report.access.canViewForecast && (
                    <Line type="monotone" dataKey="forecastCumulative" name="Forecast" stroke="#D97706" strokeWidth={2} dot={false} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyBlock title="No monthly reporting data" />}
        </Card>

        {report.access.canViewForecast ? (
          <ForecastCard report={report} title={presentation.forecastTitle} />
        ) : (
          <ContributorContextCard report={report} />
        )}
      </section>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF2F7] px-5 py-4">
          <div>
            <h2 className="text-[16px] font-bold">{presentation.breakdownTitle}</h2>
            <p className="mt-0.5 text-[12px] text-text-muted">{presentation.breakdownDescription}</p>
          </div>
          <div className="flex rounded-md border border-[#E2E8F0] p-1">
            {report.access.allowedBreakdowns.map((view) => (
              <BreakdownButton key={view} active={breakdown === view} onClick={() => setBreakdown(view)}>
                {view === 'clubs' ? 'By club' : view === 'events' ? 'By event' : 'By category'}
              </BreakdownButton>
            ))}
          </div>
        </div>
        {rows.length ? <><BreakdownTable rows={visibleRows} view={breakdown} /><PaginationBar pagination={breakdownPagination} noun={breakdown} onPageChange={setBreakdownPage} /></> : <EmptyBlock title="No breakdown data for this scope" hint="Try another fiscal year, reporting period or club." />}
      </Card>

      <section className={`grid gap-4 ${report.access.canViewArchive ? 'xl:grid-cols-2' : ''}`}>
        <Card>
          <div className="flex items-center gap-2 border-b border-[#EDF2F7] px-5 py-4">
            <AlertTriangle size={16} className="text-[#D97706]" /><h2 className="text-[16px] font-bold">{presentation.attentionTitle}</h2>
          </div>
          {report.attention.length ? (
            <div className="divide-y divide-[#EDF2F7]">
              {report.attention.map((item, index) => (
                <div key={`${item.type}-${index}`} className="flex items-center gap-3 px-5 py-3 text-[12px]">
                  <span className={`size-2 rounded-full ${item.severity === 'HIGH' ? 'bg-[#E53E3E]' : 'bg-[#D97706]'}`} />
                  <div className="min-w-0 flex-1"><p className="font-semibold">{item.title}</p><p className="text-text-muted">{item.detail}</p></div>
                  <Vnd amount={item.amount} className="font-semibold" />
                </div>
              ))}
            </div>
          ) : <EmptyBlock title="No exceptions in this scope" hint="Approved spending remains within the current plan." />}
        </Card>

        {report.access.canViewArchive && (
          <Card>
            <div className="flex items-center gap-2 border-b border-[#EDF2F7] px-5 py-4">
              <CalendarClock size={16} /><div><h2 className="text-[16px] font-bold">Generated reports</h2><p className="text-[11px] text-text-muted">Monthly reports are also generated automatically.</p></div>
            </div>
            {snapshots.isLoading ? <LoadingBlock label="Loading report archive…" /> : snapshots.data?.length ? (
              <div className="divide-y divide-[#EDF2F7]">
                {snapshots.data.slice(0, 5).map((snapshot) => (
                  <div key={snapshot.id} className="flex items-center gap-3 px-5 py-3 text-[12px]">
                    <FileCheck2 size={15} className={snapshot.status === 'GENERATED' ? 'text-[#2F855A]' : 'text-[#D97706]'} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{snapshot.period} · {snapshot.periodStart} to {snapshot.periodEnd}</p>
                      <p className="truncate text-text-muted">{snapshot.failureReason ?? `Generated ${formatDateTime(snapshot.generatedAt)}`}</p>
                    </div>
                    <Pill tone={snapshot.status === 'GENERATED' ? 'green' : 'amber'}>{snapshot.status}</Pill>
                  </div>
                ))}
              </div>
            ) : <EmptyBlock title="No generated report yet" hint="Generate a snapshot now or wait for the next scheduled monthly run." />}
          </Card>
        )}
      </section>
    </div>
  );
}
function reportPresentation(view: ReportingDashboard['access']['view'], clubName: string | null) {
  if (view === 'PROGRAM_OVERVIEW') {
    return {
      eyebrow: 'Program oversight',
      title: 'Program Budget & Expense Overview',
      description: 'Compare clubs, monitor program-wide utilization and identify financial risks that need a Chairman decision.',
      trendTitle: 'Program spending pace',
      trendDescription: 'Cumulative approved spending, planned budget and the current program projection.',
      forecastTitle: 'Program forecast',
      breakdownTitle: 'Program comparison',
      breakdownDescription: 'Start with clubs, then drill into events or spending categories.',
      attentionTitle: 'Program risks and exceptions',
    };
  }
  if (view === 'FINANCIAL_CONTROL') {
    return {
      eyebrow: 'Financial control',
      title: 'Expense Control & Reconciliation',
      description: 'Review approved actuals, pending invoices, unplanned spending and budget variance across all clubs.',
      trendTitle: 'Actual vs planned control trend',
      trendDescription: 'Use approved actuals and the current projection to spot reconciliation or overspend risks.',
      forecastTitle: 'Financial projection',
      breakdownTitle: 'Financial analysis',
      breakdownDescription: 'Category is the default control view; club and event detail remain available for investigation.',
      attentionTitle: 'Control exceptions',
    };
  }
  if (view === 'CLUB_MANAGEMENT') {
    return {
      eyebrow: 'Club management',
      title: `${clubName ?? 'My Club'} Budget Report`,
      description: 'Track your club’s approved budget, event spending, remaining funds and expected year-end position.',
      trendTitle: 'Club spending pace',
      trendDescription: 'Cumulative approved spending, planned budget and the current club projection.',
      forecastTitle: 'Club forecast',
      breakdownTitle: 'Club spending detail',
      breakdownDescription: 'Inspect the club by event or category without exposing other clubs’ data.',
      attentionTitle: 'Club items requiring attention',
    };
  }
  return {
    eyebrow: 'Operational spending',
    title: `${clubName ?? 'My Club'} Spending Status`,
    description: 'A read-only operational view of approved and pending club expenses for contributors who record spending.',
    trendTitle: 'Club actual vs planned progress',
    trendDescription: 'Approved spending is shown against the plan; pending records are excluded until reviewed.',
    forecastTitle: '',
    breakdownTitle: 'Where the club has spent',
    breakdownDescription: 'Inspect approved spending by event or category. Program-level and other-club data are hidden.',
    attentionTitle: 'Expense records to follow up',
  };
}

function ReportMetrics({ report }: { report: ReportingDashboard }) {
  const common = 'grid grid-cols-2 gap-3 xl:grid-cols-4';
  if (report.access.view === 'FINANCIAL_CONTROL') {
    return (
      <section className={common}>
        <MetricCard label="Approved actuals" amount={report.summary.actualSpending} hint={`${report.filters.source.approvedInvoiceCount} approved invoice(s)`} icon={<BarChart3 size={17} />} progress={report.summary.utilization} />
        <MetricCard label="Pending review" amount={report.summary.pendingReviewAmount} hint={`${report.summary.pendingReviewCount} invoice(s) excluded from actuals`} icon={<CalendarClock size={17} />} />
        <MetricCard label="Unplanned approved" amount={report.summary.unplannedSpending} hint="Requires allocation or reconciliation" icon={<AlertTriangle size={17} />} danger={report.summary.unplannedSpending > 0} />
        <MetricCard label="Budget remaining" amount={report.summary.remaining} hint={report.summary.remaining < 0 ? 'Approved actuals exceed budget' : 'Available after approved actuals'} icon={<Gauge size={17} />} danger={report.summary.remaining < 0} />
      </section>
    );
  }
  if (report.access.view === 'OPERATIONAL_ENTRY') {
    return (
      <section className={common}>
        <MetricCard label="Club budget" amount={report.summary.approvedBudget} hint="Approved plan for your club" icon={<WalletCards size={17} />} />
        <MetricCard label="Approved spending" amount={report.summary.actualSpending} hint={`${Math.round(report.summary.utilization)}% of club budget`} icon={<BarChart3 size={17} />} progress={report.summary.utilization} />
        <MetricCard label="Pending records" amount={report.summary.pendingReviewAmount} hint={`${report.summary.pendingReviewCount} invoice(s) awaiting review`} icon={<CalendarClock size={17} />} />
        <MetricCard label="Budget remaining" amount={report.summary.remaining} hint="Read-only club position" icon={<Gauge size={17} />} danger={report.summary.remaining < 0} />
      </section>
    );
  }
  const clubView = report.access.view === 'CLUB_MANAGEMENT';
  return (
    <section className={common}>
      <MetricCard label={clubView ? 'Club approved budget' : 'Program approved budget'} amount={report.summary.approvedBudget} hint={`${report.filters.source.planCount} plan(s) in scope`} icon={<WalletCards size={17} />} />
      <MetricCard label="Approved actuals" amount={report.summary.actualSpending} hint={`${Math.round(report.summary.utilization)}% of approved budget`} icon={<BarChart3 size={17} />} progress={report.summary.utilization} />
      <MetricCard label="Remaining" amount={report.summary.remaining} hint={report.summary.remaining < 0 ? 'Scope is over budget' : 'Budget still available'} icon={<Gauge size={17} />} danger={report.summary.remaining < 0} />
      <MetricCard label={clubView ? 'Club forecast' : 'Program forecast'} amount={report.summary.forecastAmount} hint={`${report.summary.forecastConfidence.toLowerCase()} confidence`} icon={<TrendingUp size={17} />} danger={report.summary.forecastVariance < 0} />
    </section>
  );
}

function ForecastCard({ report, title }: { report: ReportingDashboard; title: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><TrendingUp size={17} className="text-[#164844]" /><h2 className="text-[16px] font-bold">{title}</h2></div>
        <Pill tone={report.summary.forecastConfidence === 'HIGH' ? 'green' : report.summary.forecastConfidence === 'MEDIUM' ? 'amber' : 'gray'}>
          {report.summary.forecastConfidence} confidence
        </Pill>
      </div>
      <div className="mt-5 rounded-lg bg-[#F7FAFC] p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Expected spend</p>
        <p className="mt-1 text-[24px] font-bold"><Vnd amount={report.summary.forecastAmount} /></p>
        <p className={`mt-2 text-[12px] ${report.summary.forecastVariance < 0 ? 'text-[#C53030]' : 'text-[#276749]'}`}>
          {report.summary.forecastVariance < 0 ? 'Projected over budget by ' : 'Projected buffer of '}
          <Vnd amount={Math.abs(report.summary.forecastVariance)} />
        </p>
      </div>
      <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>{report.summary.forecastMethod} It is an explainable planning signal, not an AI prediction.</p>
      </div>
      <div className="mt-4 border-t border-[#EDF2F7] pt-4 text-[12px]">
        <div className="flex justify-between"><span className="text-text-muted">Pending review</span><b><Vnd amount={report.summary.pendingReviewAmount} /></b></div>
        <div className="mt-2 flex justify-between"><span className="text-text-muted">Unplanned approved</span><b><Vnd amount={report.summary.unplannedSpending} /></b></div>
      </div>
    </Card>
  );
}

function ContributorContextCard({ report }: { report: ReportingDashboard }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2"><Info size={17} className="text-[#164844]" /><h2 className="text-[16px] font-bold">Contributor view</h2></div>
      <p className="mt-3 text-[12px] leading-5 text-text-muted">
        This page supports expense entry and follow-up. It shows only your club’s approved plan and expense status; forecasting, exports, generated reports and other clubs are restricted.
      </p>
      <div className="mt-5 space-y-3 rounded-lg bg-[#F7FAFC] p-4 text-[12px]">
        <div className="flex justify-between"><span className="text-text-muted">Approved invoices</span><b>{report.filters.source.approvedInvoiceCount}</b></div>
        <div className="flex justify-between"><span className="text-text-muted">Pending invoices</span><b>{report.summary.pendingReviewCount}</b></div>
        <div className="flex justify-between"><span className="text-text-muted">Unplanned approved</span><b><Vnd amount={report.summary.unplannedSpending} /></b></div>
      </div>
    </Card>
  );
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1"><span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{label}</span>{children}</label>;
}

function MetricCard({ label, amount, hint, icon, progress, danger }: { label: string; amount: number; hint: string; icon: React.ReactNode; progress?: number; danger?: boolean }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between"><p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">{label}</p><span className="text-[#4A6B68]">{icon}</span></div>
      <p className={`mt-2 text-[21px] font-bold ${danger ? 'text-[#C53030]' : 'text-text-primary'}`}><Vnd amount={amount} /></p>
      {progress !== undefined && <ProgressBar value={progress} tone={progress > 100 ? 'amber' : 'green'} className="mt-2" />}
      <p className="mt-1 text-[11px] text-text-muted">{hint}</p>
    </Card>
  );
}

function BreakdownButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`rounded px-3 py-1.5 text-[12px] font-semibold ${active ? 'bg-[#103633] text-white' : 'text-text-muted hover:text-text-primary'}`}>{children}</button>;
}

function BreakdownTable({ rows, view }: { rows: ReportBreakdownRow[]; view: BreakdownView }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-[12px]">
        <thead className="bg-[#F7FAFC] text-[10px] uppercase tracking-wider text-text-muted">
          <tr>{[view === 'clubs' ? 'Club' : view === 'events' ? 'Event / club' : 'Category', 'Budget', 'Approved actual', 'Remaining', 'Utilization'].map((label) => <th key={label} className="px-5 py-3 text-left">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <tr key={entry.id} className="border-t border-[#EDF2F7]">
              <td className="px-5 py-3"><b>{entry.name}</b>{view === 'events' && <span className="block text-[11px] text-text-muted">{entry.clubName}</span>}</td>
              <td className="px-5"><Vnd amount={entry.budget} /></td>
              <td className="px-5"><Vnd amount={entry.actual} /></td>
              <td className={`px-5 ${entry.remaining < 0 ? 'text-[#C53030]' : ''}`}><Vnd amount={entry.remaining} /></td>
              <td className="min-w-44 px-5"><div className="flex items-center gap-3"><span className="w-10 font-mono">{Math.round(entry.utilization)}%</span><ProgressBar value={entry.utilization} tone={entry.utilization > 100 ? 'amber' : 'green'} className="flex-1" /></div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function compactMoney(value: number): string {
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000_000) return `${Math.round(value / 100_000_000) / 10}B`;
  if (absolute >= 1_000_000) return `${Math.round(value / 100_000) / 10}M`;
  if (absolute >= 1_000) return `${Math.round(value / 100) / 10}K`;
  return String(Math.round(value));
}

function formatMoney(value: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} VND`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`));
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
