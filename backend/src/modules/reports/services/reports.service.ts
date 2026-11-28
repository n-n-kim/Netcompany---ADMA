import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { PlanDataService } from 'src/common/access/plan-data.service';
import { itemBudgets } from 'src/common/budget/budget';
import { RoleName } from 'src/common/enums/role-name.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { todayVn } from 'src/common/utils/fiscal-year';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { Club } from '../../club/entities/club.entity';
import { ExpenseInvoiceItem } from '../../expense/entities/expense-invoice-item.entity';
import { ExpenseInvoice } from '../../expense/entities/expense-invoice.entity';
import { ExpenseStatus } from '../../expense/enums/expense-status.enum';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { ReportQuery } from '../dto/queries/report-query.dto';
import { ReportSnapshotListQuery } from '../dto/queries/report-snapshot-list.dto';
import { GenerateReportBody } from '../dto/requests/generate-report.dto';
import { ReportSnapshot } from '../entities/report-snapshot.entity';
import { ReportPeriod } from '../enums/report-period.enum';
import { ReportSnapshotStatus } from '../enums/report-snapshot-status.enum';
import { previousMonthPeriod, resolveReportPeriod, monthsInPeriod, dateInRange, clampDate, monthNumber, inclusiveDays } from './report-period';

export const REPORTABLE_PLAN_STATUSES = [BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED];
export const REPORT_DASHBOARD_ROLES = [RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER, RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR];
export const REPORT_MANAGEMENT_ROLES = [RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER, RoleName.CLUB_OWNER];

export type BreakdownRow = {
  id: string;
  name: string;
  clubId?: string;
  clubName?: string;
  budget: number;
  actual: number;
  remaining: number;
  utilization: number;
};

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(ExpenseInvoice) private readonly invoiceRepository: Repository<ExpenseInvoice>,
    @InjectRepository(ExpenseInvoiceItem) private readonly lineRepository: Repository<ExpenseInvoiceItem>,
    @InjectRepository(ReportSnapshot) private readonly snapshotRepository: Repository<ReportSnapshot>,
    private readonly planData: PlanDataService,
  ) {}

  async dashboard(query: ReportQuery, user: UserPayload) {
    this.ensureDashboardUser(user);
    const fiscalYear = await this.getFiscalYear(query.fiscalYearId);
    const scopedClubId = this.resolveClubScope(query.clubId, user);
    const report = await this.buildDashboard(fiscalYear, query.period, scopedClubId);
    const access = reportAccess(user.roleName);
    if (!access.canSelectClub) {
      report.filters.availableClubs = report.filters.availableClubs.filter((club) => club.id === scopedClubId);
    }
    return { ...report, access };
  }

  async exportCsv(query: ReportQuery, user: UserPayload): Promise<{ filename: string; content: string }> {
    this.ensureReportManager(user);
    const report = await this.dashboard(query, user);
    const rows: Array<Array<string | number>> = [
      ['ADMA Budget and Expense Report'],
      ['Fiscal year', report.filters.fiscalYear.year],
      ['Period', report.filters.period.label],
      ['Scope', report.filters.scope.clubName ?? 'All clubs'],
      ['Data through', report.summary.dataThrough],
      [],
      ['SUMMARY'],
      ['Approved budget', report.summary.approvedBudget],
      ['Approved actual spending', report.summary.actualSpending],
      ['Remaining', report.summary.remaining],
      ['Forecast', report.summary.forecastAmount],
      ['Pending review amount', report.summary.pendingReviewAmount],
      ['Unplanned approved spending', report.summary.unplannedSpending],
      [],
      ['BY CLUB'],
      ['Club', 'Budget', 'Actual', 'Remaining', 'Utilization %'],
      ...report.breakdowns.clubs.map((row) => [row.name, row.budget, row.actual, row.remaining, row.utilization]),
      [],
      ['BY EVENT'],
      ['Club', 'Event', 'Budget', 'Actual', 'Remaining', 'Utilization %'],
      ...report.breakdowns.events.map((row) => [row.clubName ?? '', row.name, row.budget, row.actual, row.remaining, row.utilization]),
      [],
      ['BY CATEGORY'],
      ['Category', 'Budget', 'Actual', 'Remaining', 'Utilization %'],
      ...report.breakdowns.categories.map((row) => [row.name, row.budget, row.actual, row.remaining, row.utilization]),
    ];
    const scope = report.filters.scope.clubName?.replace(/[^a-z0-9]+/gi, '-') ?? 'all-clubs';
    return {
      filename: `ADMA-FY${report.filters.fiscalYear.year}-${report.filters.period.period}-${scope}.csv`,
      content: `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`,
    };
  }

  async generate(body: GenerateReportBody, user: UserPayload): Promise<ReportSnapshot> {
    this.ensureReportManager(user);
    const fiscalYear = await this.getFiscalYear(body.fiscalYearId);
    const clubId = this.resolveClubScope(body.clubId, user);
    return this.generateSnapshot(fiscalYear, body.period, clubId, user.userId);
  }

  async listSnapshots(query: ReportSnapshotListQuery, user: UserPayload) {
    this.ensureReportManager(user);
    const clubId = this.resolveClubScope(query.clubId, user);
    const where: { fiscalYearId?: string; clubId?: string } = {};
    if (query.fiscalYearId) where.fiscalYearId = query.fiscalYearId;
    if ([RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(user.roleName)) where.clubId = clubId!;
    else if (query.clubId) where.clubId = query.clubId;
    const snapshots = await this.snapshotRepository.find({ where, order: { generatedAt: 'DESC' }, take: query.limit });
    return snapshots.map(({ data: _data, ...snapshot }) => snapshot);
  }

  /** Called by the scheduler on the first day of a month for the previous month. */
  async generateScheduledMonthly(reference = new Date()): Promise<number> {
    const previous = previousMonthPeriod(reference);
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ year: previous.year });
    if (!fiscalYear) return 0;
    const plans = await this.planRepository.findBy({ fiscalYearId: fiscalYear.id, status: In(REPORTABLE_PLAN_STATUSES) });
    if (!plans.length) {
      await this.saveIncompleteSnapshot(fiscalYear, previous.period, null, 'No approved budget plan was available for this reporting period.');
      return 1;
    }
    const clubIds = [...new Set(plans.map((plan) => plan.clubId))];
    await this.generateSnapshot(fiscalYear, previous.period, null, null);
    for (const clubId of clubIds) await this.generateSnapshot(fiscalYear, previous.period, clubId, null);
    return clubIds.length + 1;
  }

  private async generateSnapshot(fiscalYear: FiscalYear, period: ReportPeriod, clubId: string | null, generatedById: string | null) {
    const resolved = resolveReportPeriod(fiscalYear.year, period);
    const key = snapshotKey(fiscalYear.id, period, clubId);
    try {
      const report = await this.buildDashboard(fiscalYear, period, clubId);
      if (!report.filters.source.planCount) {
        return this.saveIncompleteSnapshot(fiscalYear, period, clubId, 'No approved budget plan was available for this report.', generatedById);
      }
      const existing = await this.snapshotRepository.findOneBy({ key });
      return this.snapshotRepository.save({
        ...(existing ?? {}),
        key,
        fiscalYearId: fiscalYear.id,
        clubId,
        period,
        periodStart: resolved.startDate,
        periodEnd: resolved.endDate,
        status: ReportSnapshotStatus.GENERATED,
        data: report as unknown as Record<string, unknown>,
        failureReason: null,
        generatedById,
        generatedAt: new Date(),
      });
    } catch (error) {
      return this.saveIncompleteSnapshot(
        fiscalYear,
        period,
        clubId,
        error instanceof Error ? error.message : 'Report source data could not be validated.',
        generatedById,
      );
    }
  }

  private async saveIncompleteSnapshot(
    fiscalYear: FiscalYear,
    period: ReportPeriod,
    clubId: string | null,
    reason: string,
    generatedById: string | null = null,
  ) {
    const resolved = resolveReportPeriod(fiscalYear.year, period);
    const key = snapshotKey(fiscalYear.id, period, clubId);
    const existing = await this.snapshotRepository.findOneBy({ key });
    return this.snapshotRepository.save({
      ...(existing ?? {}),
      key,
      fiscalYearId: fiscalYear.id,
      clubId,
      period,
      periodStart: resolved.startDate,
      periodEnd: resolved.endDate,
      status: ReportSnapshotStatus.INCOMPLETE,
      data: null,
      failureReason: reason,
      generatedById,
      generatedAt: new Date(),
    });
  }

  private async buildDashboard(fiscalYear: FiscalYear, selectedPeriod: ReportPeriod, selectedClubId: string | null) {
    const period = resolveReportPeriod(fiscalYear.year, selectedPeriod);
    const monthBuckets = monthsInPeriod(period);
    const allPlans = await this.planRepository.findBy({
      fiscalYearId: fiscalYear.id,
      status: In(REPORTABLE_PLAN_STATUSES),
    });
    const allClubIds = [...new Set(allPlans.map((plan) => plan.clubId))];
    const clubs = allClubIds.length ? await this.clubRepository.findBy({ id: In(allClubIds) }) : [];
    const clubNames = new Map(clubs.map((club) => [club.id, club.name]));
    const plans = selectedClubId ? allPlans.filter((plan) => plan.clubId === selectedClubId) : allPlans;
    const planIds = plans.map((plan) => plan.id);
    const allInvoices = planIds.length ? await this.invoiceRepository.findBy({ budgetPlanId: In(planIds) }) : [];
    const invoices = allInvoices.filter((invoice) => dateInRange(invoice.invoiceDate, period.startDate, period.endDate));
    const approvedInvoices = invoices.filter((invoice) => invoice.status === ExpenseStatus.APPROVED);
    const pendingInvoices = invoices.filter((invoice) => invoice.status === ExpenseStatus.PENDING_REVIEW);
    const approvedLines = approvedInvoices.length
      ? await this.lineRepository.findBy({ expenseInvoiceId: In(approvedInvoices.map((invoice) => invoice.id)) })
      : [];

    const warnings: string[] = [];
    const itemLookup = new Map<string, { planId: string; eventId: string; categoryName: string }>();
    const annualLookup = new Map<string, { planId: string }>();
    const planRows = new Map<string, BreakdownRow>();
    const eventRows = new Map<string, BreakdownRow>();
    const categoryRows = new Map<string, BreakdownRow>();
    const monthlyBudget = new Map(monthBuckets.map((month) => [month.key, 0]));
    let approvedBudget = 0;
    let upcomingPlanned = 0;
    const now = todayVn();
    const dataThrough = clampDate(now, period.startDate, period.endDate);
    const periodStarted = now >= period.startDate;
    const periodEnded = now > period.endDate;

    for (const plan of plans) {
      const content = await this.planData.load(plan.id);
      const periodOccurrences = content.occurrences.filter((row) => dateInRange(row.occurrenceDate, period.startDate, period.endDate));
      const budgetLines = itemBudgets(content.events, periodOccurrences, content.items, content.selections);
      const budgetByItem = new Map(budgetLines.map((row) => [row.itemId, row.lineTotal]));
      const eventBudget = new Map<string, number>();
      const categoryBudget = new Map<string, number>();

      for (const item of content.items) {
        const categoryName = content.categories.find((category) => category.id === item.categoryId)?.name ?? 'Uncategorized';
        const amount = budgetByItem.get(item.id) ?? 0;
        itemLookup.set(item.id, { planId: plan.id, eventId: item.eventId, categoryName });
        eventBudget.set(item.eventId, round((eventBudget.get(item.eventId) ?? 0) + amount));
        categoryBudget.set(categoryName, round((categoryBudget.get(categoryName) ?? 0) + amount));
      }

      const periodMonths = new Set(monthBuckets.map((month) => monthNumber(month.startDate)));
      const annualPurchases = content.annualPurchases.filter((item) => {
        if (selectedPeriod === ReportPeriod.ANNUAL) return true;
        if (item.expectedMonth === null) {
          warnings.push(`${plan.code} has an annual purchase without an expected month; it is excluded from partial-period totals.`);
          return false;
        }
        return periodMonths.has(item.expectedMonth);
      });
      for (const item of content.annualPurchases) annualLookup.set(item.id, { planId: plan.id });
      const annualBudget = annualPurchases.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      if (annualBudget) categoryBudget.set('Annual purchases', round((categoryBudget.get('Annual purchases') ?? 0) + annualBudget));
      const calculatedBudget = round([...eventBudget.values()].reduce((sum, value) => sum + value, 0) + annualBudget);
      const planBudget = selectedPeriod === ReportPeriod.ANNUAL && plan.approvedTotal !== null ? plan.approvedTotal : calculatedBudget;
      approvedBudget += planBudget;
      const clubName = clubNames.get(plan.clubId) ?? 'Club';
      planRows.set(plan.id, row(plan.id, clubName, planBudget, 0, plan.clubId, clubName));

      for (const event of content.events) {
        const budget = eventBudget.get(event.id) ?? 0;
        eventRows.set(event.id, row(event.id, event.title, budget, 0, plan.clubId, clubName));
      }
      for (const [name, budget] of categoryBudget) {
        const existing = categoryRows.get(name) ?? row(name, name, 0, 0);
        existing.budget = round(existing.budget + budget);
        finalize(existing);
        categoryRows.set(name, existing);
      }

      const computedAnnual = budgetLines.reduce((sum, line) => sum + line.lineTotal, 0) + annualBudget;
      const scale = selectedPeriod === ReportPeriod.ANNUAL && computedAnnual > 0 ? planBudget / computedAnnual : 1;
      for (const month of monthBuckets) {
        const occurrences = content.occurrences.filter((entry) => dateInRange(entry.occurrenceDate, month.startDate, month.endDate));
        const eventAmount = itemBudgets(content.events, occurrences, content.items, content.selections).reduce((sum, line) => sum + line.lineTotal, 0);
        const monthNumberValue = monthNumber(month.startDate);
        const purchaseAmount = content.annualPurchases
          .filter((item) => item.expectedMonth === monthNumberValue || (item.expectedMonth === null && monthNumberValue === 12 && selectedPeriod === ReportPeriod.ANNUAL))
          .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
        monthlyBudget.set(month.key, round((monthlyBudget.get(month.key) ?? 0) + (eventAmount + purchaseAmount) * scale));
      }

      if (!periodEnded) {
        const futureStart = periodStarted ? dataThrough : period.startDate;
        const futureOccurrences = periodOccurrences.filter((entry) =>
          periodStarted ? entry.occurrenceDate > futureStart : entry.occurrenceDate >= futureStart,
        );
        upcomingPlanned += itemBudgets(content.events, futureOccurrences, content.items, content.selections).reduce((sum, line) => sum + line.lineTotal, 0);
        const afterMonth = periodStarted ? monthNumber(dataThrough) : 0;
        upcomingPlanned += annualPurchases
          .filter((item) => item.expectedMonth !== null && item.expectedMonth > afterMonth)
          .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      }

      if (selectedPeriod === ReportPeriod.ANNUAL && plan.approvedTotal !== null && Math.abs(plan.approvedTotal - calculatedBudget) > 1) {
        warnings.push(`${plan.code} approved baseline differs from the current calculated plan by ${Math.round(Math.abs(plan.approvedTotal - calculatedBudget))} VND.`);
      }
    }

    const invoiceById = new Map(approvedInvoices.map((invoice) => [invoice.id, invoice]));
    let unplannedSpending = 0;
    let orphanLineCount = 0;
    for (const line of approvedLines) {
      const invoice = invoiceById.get(line.expenseInvoiceId);
      if (!invoice) continue;
      const planRow = planRows.get(invoice.budgetPlanId);
      if (planRow) planRow.actual = round(planRow.actual + line.actualAmount);
      if (line.itemId) {
        const target = itemLookup.get(line.itemId);
        if (!target) {
          orphanLineCount += 1;
          continue;
        }
        const eventRow = eventRows.get(target.eventId);
        if (eventRow) eventRow.actual = round(eventRow.actual + line.actualAmount);
        addActual(categoryRows, target.categoryName, line.actualAmount);
      } else if (line.annualPurchaseItemId) {
        if (!annualLookup.has(line.annualPurchaseItemId)) orphanLineCount += 1;
        addActual(categoryRows, 'Annual purchases', line.actualAmount);
      } else {
        unplannedSpending += line.actualAmount;
        addActual(categoryRows, line.categoryName?.trim() || 'Unplanned', line.actualAmount);
      }
    }
    if (orphanLineCount) warnings.push(`${orphanLineCount} approved expense line(s) reference planning data that is no longer available.`);

    for (const value of [...planRows.values(), ...eventRows.values(), ...categoryRows.values()]) finalize(value);
    const actualSpending = round(approvedInvoices.reduce((sum, invoice) => sum + invoice.total, 0));
    approvedBudget = round(approvedBudget);
    upcomingPlanned = round(upcomingPlanned);
    const pendingReviewAmount = round(pendingInvoices.reduce((sum, invoice) => sum + invoice.total, 0));
    const totalDays = inclusiveDays(period.startDate, period.endDate);
    const elapsedDays = !periodStarted ? 0 : periodEnded ? totalDays : inclusiveDays(period.startDate, dataThrough);
    const paceForecast = elapsedDays ? round((actualSpending / elapsedDays) * totalDays) : 0;
    const commitmentForecast = round(actualSpending + upcomingPlanned);
    const forecastAmount = periodEnded ? actualSpending : round(Math.max(paceForecast, commitmentForecast));
    const forecastConfidence = warnings.length || approvedInvoices.length < 2 ? 'LOW' : approvedInvoices.length < 5 ? 'MEDIUM' : 'HIGH';

    const monthlyActual = new Map(monthBuckets.map((month) => [month.key, 0]));
    for (const invoice of approvedInvoices) {
      const key = invoice.invoiceDate.slice(0, 7);
      if (monthlyActual.has(key)) monthlyActual.set(key, round((monthlyActual.get(key) ?? 0) + invoice.total));
    }
    const timeline = buildTimeline(monthBuckets, monthlyBudget, monthlyActual, forecastAmount, dataThrough);
    const clubsBreakdown = [...planRows.values()].sort((a, b) => b.actual - a.actual);
    const eventsBreakdown = [...eventRows.values()].filter((entry) => entry.budget || entry.actual).sort((a, b) => b.actual - a.actual);
    const categoriesBreakdown = [...categoryRows.values()].filter((entry) => entry.budget || entry.actual).sort((a, b) => b.actual - a.actual);
    const attention = [
      ...clubsBreakdown.filter((entry) => entry.actual > entry.budget && entry.budget > 0).map((entry) => ({ type: 'OVER_BUDGET', severity: 'HIGH', title: `${entry.name} is over budget`, amount: Math.abs(entry.remaining), detail: `${Math.round(entry.utilization)}% utilized` })),
      ...eventsBreakdown.filter((entry) => entry.actual > entry.budget && entry.budget > 0).map((entry) => ({ type: 'EVENT_OVER_BUDGET', severity: 'HIGH', title: `${entry.name} is over budget`, amount: Math.abs(entry.remaining), detail: entry.clubName ?? '' })),
      ...(unplannedSpending > 0 ? [{ type: 'UNPLANNED', severity: 'MEDIUM', title: 'Approved spending is not allocated to a planned item', amount: round(unplannedSpending), detail: 'Review allocation before reconciliation.' }] : []),
      ...(pendingInvoices.length ? [{ type: 'PENDING_REVIEW', severity: 'MEDIUM', title: `${pendingInvoices.length} invoice(s) are waiting for review`, amount: pendingReviewAmount, detail: 'Pending invoices are excluded from actual spending.' }] : []),
    ].slice(0, 8);

    return {
      filters: {
        fiscalYear: { id: fiscalYear.id, year: fiscalYear.year, status: fiscalYear.status },
        period,
        scope: { clubId: selectedClubId, clubName: selectedClubId ? clubNames.get(selectedClubId) ?? 'Club' : null },
        availableFiscalYears: (await this.fiscalYearRepository.find({ order: { year: 'DESC' } })).map((entry) => ({ id: entry.id, year: entry.year, status: entry.status })),
        availableClubs: clubs.map((club) => ({ id: club.id, name: club.name })).sort((a, b) => a.name.localeCompare(b.name)),
        source: { planCount: plans.length, approvedInvoiceCount: approvedInvoices.length, pendingInvoiceCount: pendingInvoices.length },
      },
      summary: {
        approvedBudget,
        actualSpending,
        remaining: round(approvedBudget - actualSpending),
        utilization: percentage(actualSpending, approvedBudget),
        pendingReviewAmount,
        pendingReviewCount: pendingInvoices.length,
        unplannedSpending: round(unplannedSpending),
        forecastAmount,
        forecastVariance: round(approvedBudget - forecastAmount),
        forecastConfidence,
        forecastMethod: 'Higher of approved-spend pace and approved actuals plus upcoming planned commitments.',
        dataThrough,
      },
      timeline,
      breakdowns: { clubs: clubsBreakdown, events: eventsBreakdown, categories: categoriesBreakdown },
      attention,
      dataQuality: {
        status: !plans.length ? 'NO_DATA' : warnings.length ? 'PARTIAL' : 'COMPLETE',
        warnings: [...new Set(warnings)],
      },
    };
  }

  private async getFiscalYear(id?: string): Promise<FiscalYear> {
    if (id) {
      const fiscalYear = await this.fiscalYearRepository.findOneBy({ id });
      if (!fiscalYear) throw new NotFoundException('Fiscal year not found');
      return fiscalYear;
    }
    const fiscalYears = await this.fiscalYearRepository.find({ order: { year: 'DESC' } });
    const preferred = fiscalYears.find((entry) => entry.status === FiscalYearStatus.OPERATING)
      ?? fiscalYears.find((entry) => entry.status === FiscalYearStatus.PLANNING)
      ?? fiscalYears[0];
    if (!preferred) throw new NotFoundException('No fiscal year is available for reporting');
    return preferred;
  }

  private resolveClubScope(requestedClubId: string | undefined, user: UserPayload): string | null {
    if ([RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(user.roleName)) {
      if (!user.clubId) throw new ForbiddenException('Club member is not assigned to a club');
      return user.clubId;
    }
    return requestedClubId ?? null;
  }

  private ensureDashboardUser(user: UserPayload) {
    if (!REPORT_DASHBOARD_ROLES.includes(user.roleName)) throw new ForbiddenException('You do not have access to reporting');
  }

  private ensureReportManager(user: UserPayload) {
    if (!REPORT_MANAGEMENT_ROLES.includes(user.roleName)) {
      throw new ForbiddenException('Your role can view operational reporting but cannot generate or export reports');
    }
  }
}
export function reportAccess(role: RoleName) {
  if (role === RoleName.CHAIRMAN) {
    return {
      role,
      view: 'PROGRAM_OVERVIEW' as const,
      canSelectClub: true,
      canViewForecast: true,
      canGenerate: true,
      canExport: true,
      canViewArchive: true,
      defaultBreakdown: 'clubs' as const,
      allowedBreakdowns: ['clubs', 'events', 'categories'] as const,
    };
  }
  if (role === RoleName.FINANCIAL_CONTROLLER) {
    return {
      role,
      view: 'FINANCIAL_CONTROL' as const,
      canSelectClub: true,
      canViewForecast: true,
      canGenerate: true,
      canExport: true,
      canViewArchive: true,
      defaultBreakdown: 'categories' as const,
      allowedBreakdowns: ['categories', 'clubs', 'events'] as const,
    };
  }
  if (role === RoleName.CLUB_OWNER) {
    return {
      role,
      view: 'CLUB_MANAGEMENT' as const,
      canSelectClub: false,
      canViewForecast: true,
      canGenerate: true,
      canExport: true,
      canViewArchive: true,
      defaultBreakdown: 'events' as const,
      allowedBreakdowns: ['events', 'categories'] as const,
    };
  }
  return {
    role,
    view: 'OPERATIONAL_ENTRY' as const,
    canSelectClub: false,
    canViewForecast: false,
    canGenerate: false,
    canExport: false,
    canViewArchive: false,
    defaultBreakdown: 'events' as const,
    allowedBreakdowns: ['events', 'categories'] as const,
  };
}

export function buildTimeline(
  months: Array<{ key: string; label: string; startDate: string; endDate: string }>,
  monthlyBudget: Map<string, number>,
  monthlyActual: Map<string, number>,
  forecastAmount: number,
  dataThrough: string,
) {
  let plannedCumulative = 0;
  let actualCumulative = 0;
  const actualAtCutoff = months
    .filter((month) => month.startDate <= dataThrough)
    .reduce((sum, month) => sum + (monthlyActual.get(month.key) ?? 0), 0);
  const future = months.filter((month) => month.endDate > dataThrough);
  const futureWeight = future.reduce((sum, month) => sum + (monthlyBudget.get(month.key) ?? 0), 0);
  let allocatedForecast = 0;
  return months.map((month, index) => {
    const planned = monthlyBudget.get(month.key) ?? 0;
    const actual = monthlyActual.get(month.key) ?? 0;
    plannedCumulative = round(plannedCumulative + planned);
    actualCumulative = round(actualCumulative + actual);
    let forecastCumulative = actualCumulative;
    if (month.endDate > dataThrough) {
      const remainingTarget = Math.max(0, forecastAmount - actualAtCutoff);
      const share = futureWeight > 0 ? remainingTarget * (planned / futureWeight) : remainingTarget / Math.max(1, future.length);
      allocatedForecast += share;
      forecastCumulative = round(actualAtCutoff + allocatedForecast);
    }
    return {
      key: month.key,
      label: month.label,
      planned: round(planned),
      actual: round(actual),
      plannedCumulative,
      actualCumulative,
      forecastCumulative,
      isFuture: month.endDate > dataThrough,
      index,
    };
  });
}

export function row(id: string, name: string, budget: number, actual: number, clubId?: string, clubName?: string): BreakdownRow {
  const value = { id, name, clubId, clubName, budget: round(budget), actual: round(actual), remaining: 0, utilization: 0 };
  finalize(value);
  return value;
}

export function addActual(rows: Map<string, BreakdownRow>, name: string, amount: number) {
  const value = rows.get(name) ?? row(name, name, 0, 0);
  value.actual = round(value.actual + amount);
  finalize(value);
  rows.set(name, value);
}

export function finalize(value: BreakdownRow) {
  value.remaining = round(value.budget - value.actual);
  value.utilization = percentage(value.actual, value.budget);
}

export function percentage(value: number, total: number): number {
  return total > 0 ? round((value / total) * 100) : value > 0 ? 100 : 0;
}

export function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function snapshotKey(fiscalYearId: string, period: ReportPeriod, clubId: string | null): string {
  return `${fiscalYearId}:${period}:${clubId ?? 'ALL'}`;
}

export function csvCell(value: string | number): string {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
