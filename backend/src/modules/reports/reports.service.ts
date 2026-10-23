import { ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { RoleName } from 'src/common/enums/role-name.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { UserRepository } from 'src/modules/user/repositories/user.repository';
import { DataSource } from 'typeorm';
import { ReportQueryDto } from './dtos/report-query.dto';

type ForecastStatus = 'ON_TRACK' | 'AT_RISK' | 'OVER_BUDGET' | 'NO_BUDGET';

interface FiscalYearRow {
  id: string;
  year: number;
  status: string;
  startedDate: string;
  endedDate: string;
}

interface ClubRow {
  clubId: string;
  clubName: string;
  approvedBudget: string;
  actualSpending: string;
  pendingAmount: string;
  unplannedSpending: string;
  approvedInvoices: number;
}

@Injectable()
export class ReportsService {
  private readonly allowedRoles = [
    RoleName.CHAIRMAN,
    RoleName.FINANCIAL_CONTROLLER,
    RoleName.CLUB_OWNER,
  ];

  constructor(
    private readonly dataSource: DataSource,
    private readonly userRepository: UserRepository,
  ) {}

  async getFinancialReport(actorId: string, query: ReportQueryDto) {
    const actor = await this.getActor(actorId);
    this.assertCanViewReports(actor);

    const fiscalYear = await this.getFiscalYear(query.fiscalYear);
    const clubId = this.resolveClubScope(actor, query.clubId);
    const asOfDate = this.resolveAsOfDate(query.asOfDate, fiscalYear);
    const parameters = [fiscalYear.id, clubId, asOfDate];

    const [summaryRows, clubRows, categoryRows, monthRows, availableClubs] = await Promise.all([
      this.dataSource.query(this.summarySql(), parameters),
      this.dataSource.query(this.clubSql(), parameters),
      this.dataSource.query(this.categorySql(), parameters),
      this.dataSource.query(this.monthSql(), [
        fiscalYear.id,
        clubId,
        asOfDate,
        fiscalYear.startedDate,
        fiscalYear.endedDate,
      ]),
      this.getAvailableClubs(actor),
    ]);

    const rawSummary = summaryRows[0] ?? {};
    const approvedBudget = Number(rawSummary.approvedBudget ?? 0);
    const actualSpending = Number(rawSummary.actualSpending ?? 0);
    const period = this.periodMetrics(fiscalYear, asOfDate);
    const forecastAmount = this.forecast(actualSpending, period);
    const dailyRate = period.elapsedDays > 0 ? actualSpending / period.elapsedDays : 0;

    const clubs = (clubRows as ClubRow[]).map((row) => {
      const budget = Number(row.approvedBudget);
      const actual = Number(row.actualSpending);
      const projected = this.forecast(actual, period);
      return {
        ...row,
        remainingBudget: this.money(Math.max(budget - actual, 0)),
        forecastAmount: this.money(projected),
        utilizationPercent: this.percent(actual, budget),
        forecastStatus: this.forecastStatus(budget, actual, projected),
      };
    });

    let cumulativeActual = 0;
    const timeline = (monthRows as Array<{ month: string; monthLabel: string; actualAmount: string; monthEnd: string }>).map(
      (row) => {
        cumulativeActual += Number(row.actualAmount);
        const rawMonthEnd = this.utcDate(row.monthEnd);
        const fiscalEnd = this.utcDate(fiscalYear.endedDate);
        const monthEnd = rawMonthEnd > fiscalEnd ? fiscalEnd : rawMonthEnd;
        const asOf = this.utcDate(asOfDate);
        const forecastDays = monthEnd > asOf ? this.daysBetween(asOf, monthEnd) : 0;
        const projected = monthEnd > asOf
          ? actualSpending + dailyRate * forecastDays
          : cumulativeActual;
        const plannedDays = Math.min(
          period.totalDays,
          Math.max(0, this.daysBetween(this.utcDate(fiscalYear.startedDate), monthEnd) + 1),
        );
        return {
          month: row.month,
          monthLabel: row.monthLabel,
          actualAmount: this.money(Number(row.actualAmount)),
          actualCumulative: this.money(cumulativeActual),
          forecastCumulative: this.money(projected),
          plannedCumulative: this.money(
            period.totalDays > 0 ? approvedBudget * (plannedDays / period.totalDays) : 0,
          ),
        };
      },
    );

    return {
      fiscalYear,
      asOfDate,
      scope: {
        clubId,
        availableClubs,
      },
      summary: {
        approvedBudget: this.money(approvedBudget),
        actualSpending: this.money(actualSpending),
        pendingAmount: this.money(Number(rawSummary.pendingAmount ?? 0)),
        unplannedSpending: this.money(Number(rawSummary.unplannedSpending ?? 0)),
        remainingBudget: this.money(Math.max(approvedBudget - actualSpending, 0)),
        forecastAmount: this.money(forecastAmount),
        utilizationPercent: this.percent(actualSpending, approvedBudget),
        forecastStatus: this.forecastStatus(approvedBudget, actualSpending, forecastAmount),
        approvedInvoices: Number(rawSummary.approvedInvoices ?? 0),
        pendingInvoices: Number(rawSummary.pendingInvoices ?? 0),
      },
      timeline,
      clubs,
      categories: categoryRows,
      methodology: {
        model: 'LINEAR_SPEND_PACE',
        elapsedDays: period.elapsedDays,
        totalDays: period.totalDays,
        note: 'Forecast uses approved expense pace from the fiscal year start through the as-of date.',
      },
    };
  }

  async exportFinancialReport(actorId: string, query: ReportQueryDto) {
    const report = await this.getFinancialReport(actorId, query);
    const header = [
      'Fiscal Year',
      'As Of Date',
      'Club',
      'Approved Budget',
      'Actual Spending',
      'Remaining Budget',
      'Forecast at Year End',
      'Pending Amount',
      'Unplanned Spending',
      'Forecast Status',
    ];
    const rows = report.clubs.map((club) => [
      report.fiscalYear.year,
      report.asOfDate,
      club.clubName,
      club.approvedBudget,
      club.actualSpending,
      club.remainingBudget,
      club.forecastAmount,
      club.pendingAmount,
      club.unplannedSpending,
      club.forecastStatus,
    ]);
    const csv = `\uFEFF${[header, ...rows].map((row) => row.map((cell) => this.csvCell(cell)).join(',')).join('\n')}`;
    return { fileName: `adma-financial-report-fy-${report.fiscalYear.year}.csv`, csv };
  }

  private async getFiscalYear(requestedYear?: number): Promise<FiscalYearRow> {
    const rows = (await this.dataSource.query(
      `
        SELECT id, year, status,
          started_date::date::text AS "startedDate",
          ended_date::date::text AS "endedDate"
        FROM fiscal_year
        WHERE ($1::int IS NULL OR year = $1)
        ORDER BY
          CASE WHEN CURRENT_DATE BETWEEN started_date::date AND ended_date::date THEN 0 ELSE 1 END,
          year DESC
        LIMIT 1
      `,
      [requestedYear ?? null],
    )) as FiscalYearRow[];
    if (!rows[0]) throw new NotFoundException('Fiscal year not found');
    return rows[0];
  }

  private async getAvailableClubs(actor: User) {
    const clubId = actor.roleName === RoleName.CLUB_OWNER ? actor.clubId : null;
    return this.dataSource.query(
      `SELECT id, name FROM club WHERE ($1::uuid IS NULL OR id = $1) ORDER BY name`,
      [clubId],
    );
  }

  private resolveClubScope(actor: User, requestedClubId?: string) {
    if (actor.roleName === RoleName.CLUB_OWNER) {
      if (!actor.clubId) throw new ForbiddenException('User is not assigned to a club');
      if (requestedClubId && requestedClubId !== actor.clubId) {
        throw new ForbiddenException('Club Owner can only view their assigned club');
      }
      return actor.clubId;
    }
    return requestedClubId ?? null;
  }

  private resolveAsOfDate(requestedDate: string | undefined, fiscalYear: FiscalYearRow) {
    const today = this.utcDate(new Date().toISOString().slice(0, 10));
    const requested = requestedDate ? this.utcDate(requestedDate) : today;
    const start = this.utcDate(fiscalYear.startedDate);
    const end = this.utcDate(fiscalYear.endedDate);
    const noLaterThanToday = requested > today ? today : requested;
    if (noLaterThanToday < start) return fiscalYear.startedDate;
    if (noLaterThanToday > end) return fiscalYear.endedDate;
    return noLaterThanToday.toISOString().slice(0, 10);
  }

  private periodMetrics(fiscalYear: FiscalYearRow, asOfDate: string) {
    const start = this.utcDate(fiscalYear.startedDate);
    const end = this.utcDate(fiscalYear.endedDate);
    const asOf = this.utcDate(asOfDate);
    const totalDays = this.daysBetween(start, end) + 1;
    const elapsedDays = Math.min(totalDays, Math.max(1, this.daysBetween(start, asOf) + 1));
    return { totalDays, elapsedDays };
  }

  private forecast(actual: number, period: { totalDays: number; elapsedDays: number }) {
    const dailyRate = period.elapsedDays > 0 ? actual / period.elapsedDays : 0;
    return period.elapsedDays >= period.totalDays ? actual : dailyRate * period.totalDays;
  }

  private forecastStatus(budget: number, actual: number, forecast: number): ForecastStatus {
    if (budget <= 0) return actual > 0 ? 'OVER_BUDGET' : 'NO_BUDGET';
    if (actual > budget) return 'OVER_BUDGET';
    if (forecast > budget) return 'AT_RISK';
    return 'ON_TRACK';
  }

  private summarySql() {
    return `
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id)
          candidate.id, candidate.club_id, candidate.total_planned_amount
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
          AND candidate.fiscal_year_id = $1
          AND ($2::uuid IS NULL OR candidate.club_id = $2)
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), expense_totals AS (
        SELECT
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'APPROVED'), 0) AS actual_spending,
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'PENDING_REVIEW'), 0) AS pending_amount,
          COALESCE(SUM(item.actual_amount) FILTER (
            WHERE invoice.status = 'APPROVED' AND item.budget_plan_item_id IS NULL
          ), 0) AS unplanned_spending,
          COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'APPROVED') AS approved_invoices,
          COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'PENDING_REVIEW') AS pending_invoices
        FROM expense_invoice invoice
        JOIN latest_plan ON latest_plan.id = invoice.budget_plan_id
        LEFT JOIN expense_invoice_item item ON item.expense_invoice_id = invoice.id
        WHERE invoice.invoice_date <= $3::date
      )
      SELECT
        COALESCE((SELECT SUM(total_planned_amount) FROM latest_plan), 0)::text AS "approvedBudget",
        COALESCE(expense_totals.actual_spending, 0)::text AS "actualSpending",
        COALESCE(expense_totals.pending_amount, 0)::text AS "pendingAmount",
        COALESCE(expense_totals.unplanned_spending, 0)::text AS "unplannedSpending",
        COALESCE(expense_totals.approved_invoices, 0)::int AS "approvedInvoices",
        COALESCE(expense_totals.pending_invoices, 0)::int AS "pendingInvoices"
      FROM expense_totals
    `;
  }

  private clubSql() {
    return `
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id)
          candidate.id, candidate.club_id, candidate.total_planned_amount
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
          AND candidate.fiscal_year_id = $1
          AND ($2::uuid IS NULL OR candidate.club_id = $2)
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), expense_totals AS (
        SELECT invoice.club_id,
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'APPROVED'), 0) AS actual_spending,
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'PENDING_REVIEW'), 0) AS pending_amount,
          COALESCE(SUM(item.actual_amount) FILTER (
            WHERE invoice.status = 'APPROVED' AND item.budget_plan_item_id IS NULL
          ), 0) AS unplanned_spending,
          COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'APPROVED') AS approved_invoices
        FROM expense_invoice invoice
        JOIN latest_plan ON latest_plan.id = invoice.budget_plan_id
        LEFT JOIN expense_invoice_item item ON item.expense_invoice_id = invoice.id
        WHERE invoice.invoice_date <= $3::date
        GROUP BY invoice.club_id
      )
      SELECT club.id AS "clubId", club.name AS "clubName",
        COALESCE(latest_plan.total_planned_amount, 0)::text AS "approvedBudget",
        COALESCE(expense_totals.actual_spending, 0)::text AS "actualSpending",
        COALESCE(expense_totals.pending_amount, 0)::text AS "pendingAmount",
        COALESCE(expense_totals.unplanned_spending, 0)::text AS "unplannedSpending",
        COALESCE(expense_totals.approved_invoices, 0)::int AS "approvedInvoices"
      FROM club
      LEFT JOIN latest_plan ON latest_plan.club_id = club.id
      LEFT JOIN expense_totals ON expense_totals.club_id = club.id
      WHERE ($2::uuid IS NULL OR club.id = $2)
        AND (latest_plan.id IS NOT NULL OR expense_totals.club_id IS NOT NULL)
      ORDER BY club.name
    `;
  }

  private categorySql() {
    return `
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id) candidate.id, candidate.club_id
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
          AND candidate.fiscal_year_id = $1
          AND ($2::uuid IS NULL OR candidate.club_id = $2)
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), approved_category AS (
        SELECT item.category, SUM(item.line_total) AS approved_budget
        FROM budget_plan_item item
        JOIN budget_plan_group plan_group ON plan_group.id = item.group_id
        JOIN latest_plan ON latest_plan.id = plan_group.budget_plan_id
        GROUP BY item.category
      ), actual_category AS (
        SELECT item.category, SUM(item.actual_amount) AS actual_spending
        FROM expense_invoice_item item
        JOIN expense_invoice invoice ON invoice.id = item.expense_invoice_id
        JOIN latest_plan ON latest_plan.id = invoice.budget_plan_id
        WHERE invoice.status = 'APPROVED' AND invoice.invoice_date <= $3::date
        GROUP BY item.category
      )
      SELECT COALESCE(approved_category.category, actual_category.category) AS category,
        COALESCE(approved_category.approved_budget, 0)::text AS "approvedBudget",
        COALESCE(actual_category.actual_spending, 0)::text AS "actualSpending"
      FROM approved_category
      FULL OUTER JOIN actual_category ON actual_category.category = approved_category.category
      ORDER BY category
    `;
  }

  private monthSql() {
    return `
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id) candidate.id
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
          AND candidate.fiscal_year_id = $1
          AND ($2::uuid IS NULL OR candidate.club_id = $2)
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), month_series AS (
        SELECT generate_series(
          date_trunc('month', $4::date),
          date_trunc('month', $5::date),
          interval '1 month'
        )::date AS month_start
      ), monthly_actual AS (
        SELECT date_trunc('month', invoice.invoice_date)::date AS month_start,
          SUM(item.actual_amount) AS actual_amount
        FROM expense_invoice invoice
        JOIN expense_invoice_item item ON item.expense_invoice_id = invoice.id
        JOIN latest_plan ON latest_plan.id = invoice.budget_plan_id
        WHERE invoice.status = 'APPROVED' AND invoice.invoice_date <= $3::date
        GROUP BY date_trunc('month', invoice.invoice_date)::date
      )
      SELECT to_char(month_series.month_start, 'YYYY-MM') AS month,
        to_char(month_series.month_start, 'Mon') AS "monthLabel",
        (month_series.month_start + interval '1 month - 1 day')::date::text AS "monthEnd",
        COALESCE(monthly_actual.actual_amount, 0)::text AS "actualAmount"
      FROM month_series
      LEFT JOIN monthly_actual ON monthly_actual.month_start = month_series.month_start
      ORDER BY month_series.month_start
    `;
  }

  private async getActor(actorId: string) {
    const actor = await this.userRepository.findOne({ where: { id: actorId } });
    if (!actor) throw new UnauthorizedException('Authenticated user no longer exists');
    return actor;
  }

  private assertCanViewReports(actor: User) {
    if (!this.allowedRoles.includes(actor.roleName)) {
      throw new ForbiddenException('Reports are only available to Chairman, Financial Controller and Club Owner');
    }
  }

  private utcDate(value: string) {
    return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  }

  private daysBetween(start: Date, end: Date) {
    return Math.floor((end.getTime() - start.getTime()) / 86_400_000);
  }

  private money(value: number) {
    return (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);
  }

  private percent(value: number, total: number) {
    return total > 0 ? Math.round((value / total) * 10_000) / 100 : 0;
  }

  private csvCell(value: unknown) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
  }
}

