import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { RoleName } from 'src/common/enums/role-name.enum';
import { BudgetPlanItem } from 'src/modules/budget-plans/entities/budget-plan-item.entity';
import { BudgetPlan } from 'src/modules/budget-plans/entities/budget-plan.entity';
import { BudgetPlanStatus } from 'src/modules/budget-plans/enums/budget-plan-status.enum';
import { User } from 'src/modules/user/entities/user.entity';
import { UserRepository } from 'src/modules/user/repositories/user.repository';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  ExpenseCreateDto,
  ExpenseItemInput,
  ExpenseListQueryDto,
  ExpenseReviewUpdateDto,
  ExpenseUpdateDto,
} from '../dtos/expense-invoice.dto';
import { ExpenseDocument } from '../entities/expense-document.entity';
import { ExpenseHistory } from '../entities/expense-history.entity';
import { ExpenseInvoiceItem } from '../entities/expense-invoice-item.entity';
import { ExpenseInvoice } from '../entities/expense-invoice.entity';
import { ExpenseHistoryEvent } from '../enums/expense-history-event.enum';
import { ExpenseInvoiceStatus } from '../enums/expense-invoice-status.enum';

export interface UploadedExpenseFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class ExpensesService {
  private readonly uploadDirectory = join(process.cwd(), 'uploads', 'expenses');

  constructor(
    private readonly dataSource: DataSource,
    private readonly userRepository: UserRepository,
  ) {}

  async list(actorId: string, query: ExpenseListQueryDto) {
    const actor = await this.getActor(actorId);
    const repository = this.dataSource.getRepository(ExpenseInvoice);
    const builder = repository
      .createQueryBuilder('invoice')
      .leftJoinAndSelect('invoice.club', 'club')
      .leftJoinAndSelect('invoice.submittedBy', 'submittedBy')
      .leftJoinAndSelect('invoice.reviewedBy', 'reviewedBy')
      .leftJoinAndSelect('invoice.items', 'items')
      .leftJoinAndSelect('invoice.budgetPlan', 'budgetPlan')
      .distinct(true);

    this.applyVisibility(builder, actor, query.scope, query.clubId);
    if (query.status) builder.andWhere('invoice.status = :status', { status: query.status });
    if (query.fiscalYearId) {
      builder.andWhere('budgetPlan.fiscalYearId = :fiscalYearId', { fiscalYearId: query.fiscalYearId });
    }
    if (query.search) {
      builder.andWhere('(invoice.invoiceNumber ILIKE :search OR invoice.vendorName ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }
    if (query.fromDate) builder.andWhere('invoice.invoiceDate >= :fromDate', { fromDate: query.fromDate });
    if (query.toDate) builder.andWhere('invoice.invoiceDate <= :toDate', { toDate: query.toDate });
    if (query.waitingDays) {
      builder.andWhere("invoice.submittedAt <= NOW() - (:waitingDays * INTERVAL '1 day')", {
        waitingDays: query.waitingDays,
      });
    }
    if (query.allocation === 'UNPLANNED') {
      builder.andWhere(
        'EXISTS (SELECT 1 FROM expense_invoice_item allocation_item WHERE allocation_item.expense_invoice_id = invoice.id AND allocation_item.budget_plan_item_id IS NULL)',
      );
    }
    if (query.allocation === 'PLANNED') {
      builder.andWhere(
        'NOT EXISTS (SELECT 1 FROM expense_invoice_item allocation_item WHERE allocation_item.expense_invoice_id = invoice.id AND allocation_item.budget_plan_item_id IS NULL)',
      );
    }

    if (query.sort === 'OLDEST') builder.orderBy('invoice.submittedAt', 'ASC', 'NULLS LAST');
    else if (query.sort === 'HIGHEST_AMOUNT') builder.orderBy('invoice.total', 'DESC');
    else if (query.sort === 'CLUB') builder.orderBy('club.name', 'ASC');
    else builder.orderBy('invoice.updatedAt', 'DESC');

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [invoices, total] = await builder.skip((page - 1) * limit).take(limit).getManyAndCount();
    return {
      invoices: invoices.map((invoice) => this.mapInvoice(invoice, true)),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getSummary(actorId: string, clubId?: string, fiscalYearId?: string) {
    const actor = await this.getActor(actorId);
    const parameters: unknown[] = [];
    const clauses = this.visibilitySql(actor, clubId, parameters, 'invoice');
    if (fiscalYearId) {
      parameters.push(fiscalYearId);
      clauses.push(`plan.fiscal_year_id = $${parameters.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await this.dataSource.query(
      `
        SELECT
          COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'PENDING_REVIEW')::int AS "pendingCount",
          COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'APPROVED')::int AS "approvedCount",
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'APPROVED'), 0)::text AS "actualSpending",
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'PENDING_REVIEW'), 0)::text AS "pendingAmount",
          COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'APPROVED' AND item.budget_plan_item_id IS NULL), 0)::text AS "unplannedSpending",
          COUNT(DISTINCT invoice.club_id)::int AS "clubCount"
        FROM expense_invoice invoice
        JOIN budget_plan plan ON plan.id = invoice.budget_plan_id
        LEFT JOIN expense_invoice_item item ON item.expense_invoice_id = invoice.id
        ${where}
      `,
      parameters,
    );

    const planParameters: unknown[] = [];
    const planClauses = [`candidate.status = 'APPROVED'`];
    if (actor.roleName === RoleName.CLUB_OWNER || actor.roleName === RoleName.CONTRIBUTOR) {
      planParameters.push(actor.clubId);
      planClauses.push(`candidate.club_id = $${planParameters.length}`);
    } else if (clubId) {
      planParameters.push(clubId);
      planClauses.push(`candidate.club_id = $${planParameters.length}`);
    }
    if (fiscalYearId) {
      planParameters.push(fiscalYearId);
      planClauses.push(`candidate.fiscal_year_id = $${planParameters.length}`);
    }
    const approvedRows = await this.dataSource.query(
      `
        SELECT COALESCE(SUM(latest.total_planned_amount), 0)::text AS "approvedAmount"
        FROM (
          SELECT DISTINCT ON (candidate.club_id) candidate.total_planned_amount
          FROM budget_plan candidate
          WHERE ${planClauses.join(' AND ')}
          ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
        ) latest
      `,
      planParameters,
    );
    return { ...rows[0], approvedAmount: approvedRows[0]?.approvedAmount ?? '0' };
  }

  async getReferenceData(actorId: string) {
    const actor = await this.getActor(actorId);
    const repository = this.dataSource.getRepository(BudgetPlan);
    const builder = repository
      .createQueryBuilder('plan')
      .leftJoinAndSelect('plan.club', 'club')
      .leftJoinAndSelect('plan.fiscalYear', 'fiscalYear')
      .leftJoinAndSelect('plan.groups', 'groups')
      .leftJoinAndSelect('groups.items', 'items')
      .where('plan.status = :status', { status: BudgetPlanStatus.APPROVED })
      .orderBy('plan.updatedAt', 'DESC')
      .addOrderBy('groups.sortOrder', 'ASC')
      .addOrderBy('items.sortOrder', 'ASC');
    if (actor.roleName === RoleName.CLUB_OWNER || actor.roleName === RoleName.CONTRIBUTOR) {
      if (!actor.clubId) throw new ForbiddenException('User is not assigned to a club');
      builder.andWhere('plan.clubId = :clubId', { clubId: actor.clubId });
    }
    const plans = await builder.getMany();
    return plans.map((plan) => ({
      id: plan.id,
      title: plan.title,
      clubId: plan.clubId,
      clubName: plan.club?.name,
      fiscalYearId: plan.fiscalYearId,
      fiscalYear: plan.fiscalYear?.year,
      approvedAmount: plan.totalPlannedAmount,
      items: (plan.groups ?? []).flatMap((group) =>
        (group.items ?? []).map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category,
          unit: item.unit,
          approvedQuantity: item.quantity,
          approvedUnitPrice: item.unitPrice,
          approvedAmount: item.lineTotal,
        })),
      ),
    }));
  }

  async getEventSpendingSummary(actorId: string) {
    const actor = await this.getActor(actorId);
    if (![RoleName.CHAIRMAN, RoleName.CLUB_OWNER].includes(actor.roleName)) {
      throw new ForbiddenException('Event spending summary is only available to Chairman and Club Owner');
    }
    if (actor.roleName === RoleName.CLUB_OWNER && !actor.clubId) {
      throw new ForbiddenException('User is not assigned to a club');
    }

    const parameters: unknown[] = [];
    const clubFilter = actor.roleName === RoleName.CLUB_OWNER
      ? (parameters.push(actor.clubId), `AND candidate.club_id = $${parameters.length}`)
      : '';

    return this.dataSource.query(
      `
        WITH latest_plan AS (
          SELECT DISTINCT ON (candidate.club_id)
            candidate.id, candidate.club_id
          FROM budget_plan candidate
          WHERE candidate.status = 'APPROVED' ${clubFilter}
          ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
        ), actual_item AS (
          SELECT expense_item.budget_plan_item_id,
            COALESCE(SUM(expense_item.actual_amount), 0) AS spent_amount
          FROM expense_invoice_item expense_item
          JOIN expense_invoice invoice ON invoice.id = expense_item.expense_invoice_id
          JOIN latest_plan ON latest_plan.id = invoice.budget_plan_id
          WHERE invoice.status = 'APPROVED'
            AND expense_item.budget_plan_item_id IS NOT NULL
          GROUP BY expense_item.budget_plan_item_id
        ), planned_rows AS (
          SELECT
            item.id,
            item.id AS budget_plan_item_id,
            club.id AS club_id,
            club.name AS club_name,
            plan_group.name AS event_name,
            item.name AS item_name,
            item.unit,
            item.line_total::text AS budget_amount,
            COALESCE(actual_item.spent_amount, 0)::text AS spent_amount,
            GREATEST(item.line_total - COALESCE(actual_item.spent_amount, 0), 0)::text AS remaining_amount,
            CASE
              WHEN COALESCE(actual_item.spent_amount, 0) = 0 THEN 'NOT_SPENT'
              WHEN actual_item.spent_amount < item.line_total THEN 'AVAILABLE'
              WHEN actual_item.spent_amount = item.line_total THEN 'FULLY_SPENT'
              ELSE 'OVER_BUDGET'
            END AS status,
            NULL::varchar AS invoice_number,
            plan_group.sort_order AS event_order,
            item.sort_order AS item_order
          FROM latest_plan
          JOIN club ON club.id = latest_plan.club_id
          JOIN budget_plan_group plan_group
            ON plan_group.budget_plan_id = latest_plan.id AND plan_group.type = 'EVENT'
          JOIN budget_plan_item item ON item.group_id = plan_group.id
          LEFT JOIN actual_item ON actual_item.budget_plan_item_id = item.id
        ), unplanned_rows AS (
          SELECT
            expense_item.id,
            NULL::uuid AS budget_plan_item_id,
            club.id AS club_id,
            club.name AS club_name,
            'Not assigned to event'::varchar AS event_name,
            expense_item.description AS item_name,
            expense_item.unit,
            NULL::text AS budget_amount,
            expense_item.actual_amount::text AS spent_amount,
            NULL::text AS remaining_amount,
            'UNPLANNED'::varchar AS status,
            invoice.invoice_number,
            2147483647 AS event_order,
            expense_item.sort_order AS item_order
          FROM latest_plan
          JOIN club ON club.id = latest_plan.club_id
          JOIN expense_invoice invoice
            ON invoice.budget_plan_id = latest_plan.id AND invoice.status = 'APPROVED'
          JOIN expense_invoice_item expense_item
            ON expense_item.expense_invoice_id = invoice.id
            AND expense_item.budget_plan_item_id IS NULL
        )
        SELECT
          summary.id,
          summary.budget_plan_item_id AS "budgetPlanItemId",
          summary.club_id AS "clubId",
          summary.club_name AS "clubName",
          summary.event_name AS "eventName",
          summary.item_name AS "itemName",
          summary.unit,
          summary.budget_amount AS "budgetAmount",
          summary.spent_amount AS "spentAmount",
          summary.remaining_amount AS "remainingAmount",
          summary.status,
          summary.invoice_number AS "invoiceNumber"
        FROM (
          SELECT * FROM planned_rows
          UNION ALL
          SELECT * FROM unplanned_rows
        ) summary
        ORDER BY summary.club_name, summary.event_order, summary.item_order, summary.item_name
      `,
      parameters,
    );
  }

  async getClubSummaries(actorId: string, fiscalYearId?: string) {
    const actor = await this.getActor(actorId);
    const parameters: unknown[] = [];
    const planFilter = fiscalYearId
      ? (parameters.push(fiscalYearId), `AND candidate.fiscal_year_id = $${parameters.length}`)
      : '';
    const clubFilter =
      actor.roleName === RoleName.CLUB_OWNER || actor.roleName === RoleName.CONTRIBUTOR
        ? (parameters.push(actor.clubId), `WHERE club.id = $${parameters.length}`)
        : '';
    const rows = await this.dataSource.query(
      `
        WITH latest_plan AS (
          SELECT DISTINCT ON (candidate.club_id)
            candidate.id, candidate.club_id, candidate.title, candidate.fiscal_year_id,
            candidate.total_planned_amount
          FROM budget_plan candidate
          WHERE candidate.status = 'APPROVED' ${planFilter}
          ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
        ), expense_totals AS (
          SELECT invoice.club_id,
            COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'APPROVED'), 0) AS actual_spending,
            COALESCE(SUM(item.actual_amount) FILTER (WHERE invoice.status = 'PENDING_REVIEW'), 0) AS pending_amount,
            COALESCE(SUM(item.actual_amount) FILTER (
              WHERE invoice.status = 'APPROVED' AND item.budget_plan_item_id IS NULL
            ), 0) AS unplanned_spending,
            COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'APPROVED')::int AS approved_invoices,
            COUNT(DISTINCT invoice.id) FILTER (WHERE invoice.status = 'PENDING_REVIEW')::int AS pending_invoices
          FROM expense_invoice invoice
          LEFT JOIN expense_invoice_item item ON item.expense_invoice_id = invoice.id
          GROUP BY invoice.club_id
        )
        SELECT club.id AS "clubId", club.name AS "clubName",
          latest_plan.id AS "budgetPlanId", latest_plan.title AS "budgetPlanTitle",
          latest_plan.fiscal_year_id AS "fiscalYearId",
          COALESCE(latest_plan.total_planned_amount, 0)::text AS "approvedAmount",
          COALESCE(expense_totals.actual_spending, 0)::text AS "actualSpending",
          COALESCE(expense_totals.pending_amount, 0)::text AS "pendingAmount",
          COALESCE(expense_totals.unplanned_spending, 0)::text AS "unplannedSpending",
          COALESCE(expense_totals.approved_invoices, 0)::int AS "approvedInvoices",
          COALESCE(expense_totals.pending_invoices, 0)::int AS "pendingInvoices"
        FROM club
        LEFT JOIN latest_plan ON latest_plan.club_id = club.id
        LEFT JOIN expense_totals ON expense_totals.club_id = club.id
        ${clubFilter}
        ORDER BY club.name
      `,
      parameters,
    );
    return rows;
  }

  async getClubDetail(actorId: string, clubId: string) {
    const actor = await this.getActor(actorId);
    if (
      (actor.roleName === RoleName.CLUB_OWNER || actor.roleName === RoleName.CONTRIBUTOR) &&
      actor.clubId !== clubId
    ) {
      throw new ForbiddenException('You cannot view expenses for this club');
    }
    const summaries = await this.getClubSummaries(actorId);
    const summary = summaries.find((item: { clubId: string }) => item.clubId === clubId);
    if (!summary) throw new NotFoundException('Club not found');

    const plan = summary.budgetPlanId
      ? await this.dataSource.getRepository(BudgetPlan).findOne({
          where: { id: summary.budgetPlanId },
          relations: { groups: { items: true }, fiscalYear: true },
          order: { groups: { sortOrder: 'ASC', items: { sortOrder: 'ASC' } } },
        })
      : null;
    const spendingRows = (await this.dataSource.query(
      `
        SELECT item.budget_plan_item_id AS "budgetPlanItemId",
          COALESCE(SUM(item.actual_quantity), 0)::text AS "actualQuantity",
          COALESCE(SUM(item.actual_amount), 0)::text AS "actualSpending"
        FROM expense_invoice_item item
        JOIN expense_invoice invoice ON invoice.id = item.expense_invoice_id
        WHERE invoice.club_id = $1 AND invoice.status = 'APPROVED'
          AND item.budget_plan_item_id IS NOT NULL
        GROUP BY item.budget_plan_item_id
      `,
      [clubId],
    )) as Array<{ budgetPlanItemId: string; actualQuantity: string; actualSpending: string }>;
    const spendingByItem = new Map(spendingRows.map((row) => [row.budgetPlanItemId, row]));
    const budgetItems = (plan?.groups ?? []).flatMap((group) =>
      (group.items ?? []).map((item) => {
        const actual = spendingByItem.get(item.id);
        const quantity = Number(actual?.actualQuantity ?? 0);
        const spending = Number(actual?.actualSpending ?? 0);
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          unit: item.unit,
          approvedQuantity: item.quantity,
          approvedUnitPrice: item.unitPrice,
          approvedAmount: item.lineTotal,
          actualQuantity: String(quantity),
          actualUnitPrice: quantity > 0 ? this.money(spending / quantity) : '0.00',
          actualSpending: this.money(spending),
          exceedsApproved: spending > Number(item.lineTotal),
        };
      }),
    );
    const invoiceRepository = this.dataSource.getRepository(ExpenseInvoice);
    const invoices = await invoiceRepository.find({
      where: { clubId },
      relations: {
        submittedBy: true,
        reviewedBy: true,
        items: { budgetPlanItem: true },
        history: { actor: true },
      },
      order: { updatedAt: 'DESC' },
    });
    return {
      summary,
      fiscalYear: plan?.fiscalYear?.year,
      budgetItems,
      invoices: invoices.map((invoice) => this.mapInvoice(invoice)),
    };
  }

  async getReport(actorId: string) {
    const actor = await this.getActor(actorId);
    if (![RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER].includes(actor.roleName)) {
      throw new ForbiddenException('Expense reports are only available to Chairman and Financial Controller');
    }
    const categories = await this.dataSource.query(`
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id) candidate.id
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), approved_category AS (
        SELECT item.category, SUM(item.line_total) AS approved_amount
        FROM budget_plan_item item
        JOIN budget_plan_group plan_group ON plan_group.id = item.group_id
        JOIN latest_plan ON latest_plan.id = plan_group.budget_plan_id
        GROUP BY item.category
      ), actual_category AS (
        SELECT item.category, SUM(item.actual_amount) AS actual_spending
        FROM expense_invoice_item item
        JOIN expense_invoice invoice ON invoice.id = item.expense_invoice_id
        WHERE invoice.status = 'APPROVED'
        GROUP BY item.category
      )
      SELECT COALESCE(approved_category.category, actual_category.category) AS category,
        COALESCE(approved_category.approved_amount, 0)::text AS "approvedAmount",
        COALESCE(actual_category.actual_spending, 0)::text AS "actualSpending"
      FROM approved_category
      FULL OUTER JOIN actual_category ON actual_category.category = approved_category.category
      ORDER BY category
    `);
    const budgetItems = await this.dataSource.query(`
      WITH latest_plan AS (
        SELECT DISTINCT ON (candidate.club_id) candidate.id, candidate.club_id
        FROM budget_plan candidate
        WHERE candidate.status = 'APPROVED'
        ORDER BY candidate.club_id, candidate.reviewed_at DESC NULLS LAST, candidate.updated_at DESC
      ), actual_item AS (
        SELECT item.budget_plan_item_id, SUM(item.actual_amount) AS actual_spending
        FROM expense_invoice_item item
        JOIN expense_invoice invoice ON invoice.id = item.expense_invoice_id
        WHERE invoice.status = 'APPROVED' AND item.budget_plan_item_id IS NOT NULL
        GROUP BY item.budget_plan_item_id
      )
      SELECT item.id, club.name AS "clubName", item.name, item.category,
        item.line_total::text AS "approvedAmount",
        COALESCE(actual_item.actual_spending, 0)::text AS "actualSpending"
      FROM budget_plan_item item
      JOIN budget_plan_group plan_group ON plan_group.id = item.group_id
      JOIN latest_plan ON latest_plan.id = plan_group.budget_plan_id
      JOIN club ON club.id = latest_plan.club_id
      LEFT JOIN actual_item ON actual_item.budget_plan_item_id = item.id
      ORDER BY club.name, item.sort_order
    `);
    return { categories, budgetItems };
  }

  async getById(actorId: string, invoiceId: string) {
    const actor = await this.getActor(actorId);
    const invoice = await this.loadInvoice(invoiceId);
    this.assertCanView(actor, invoice);
    return this.mapInvoice(invoice, true);
  }

  async createDraft(actorId: string, dto: ExpenseCreateDto) {
    const actor = await this.getActor(actorId);
    this.assertClubSubmitter(actor);
    const clubId = actor.clubId!;
    await this.assertApprovedPlan(dto.budgetPlanId, clubId);
    await this.assertAllocations(dto.budgetPlanId, dto.items);
    await this.assertInvoiceNumberAvailable(clubId, dto.invoiceNumber);

    const invoiceId = await this.dataSource.transaction(async (manager) => {
      const invoice = manager.create(ExpenseInvoice, {
        budgetPlanId: dto.budgetPlanId,
        clubId,
        submittedById: actor.id,
        invoiceNumber: dto.invoiceNumber,
        invoiceDate: dto.invoiceDate,
        vendorName: dto.vendorName,
        description: dto.description ?? null,
        note: dto.note ?? null,
        total: this.total(dto.items),
        status: ExpenseInvoiceStatus.DRAFT,
      });
      const saved = await manager.save(invoice);
      await this.replaceItems(manager, saved.id, dto.items);
      await this.writeHistory(manager, saved.id, actor, ExpenseHistoryEvent.DRAFT_CREATED, null, {
        invoiceNumber: saved.invoiceNumber,
        total: saved.total,
      });
      return saved.id;
    });
    return this.getById(actorId, invoiceId);
  }

  async updateDraft(actorId: string, invoiceId: string, dto: ExpenseUpdateDto) {
    const actor = await this.getActor(actorId);
    await this.dataSource.transaction(async (manager) => {
      const invoice = await this.lockInvoice(manager, invoiceId);
      this.assertCanEditDraft(actor, invoice);
      this.assertVersion(invoice, dto.version);
      const budgetPlanId = dto.budgetPlanId ?? invoice.budgetPlanId;
      await this.assertApprovedPlan(budgetPlanId, invoice.clubId, manager);
      if (dto.items) await this.assertAllocations(budgetPlanId, dto.items, manager);
      if (dto.invoiceNumber && dto.invoiceNumber !== invoice.invoiceNumber) {
        await this.assertInvoiceNumberAvailable(invoice.clubId, dto.invoiceNumber, invoice.id, manager);
      }
      const before = this.snapshot(invoice);
      const items = dto.items;
      Object.assign(invoice, {
        budgetPlanId,
        invoiceNumber: dto.invoiceNumber ?? invoice.invoiceNumber,
        invoiceDate: dto.invoiceDate ?? invoice.invoiceDate,
        vendorName: dto.vendorName ?? invoice.vendorName,
        description: dto.description === undefined ? invoice.description : dto.description,
        note: dto.note === undefined ? invoice.note : dto.note,
        total: items ? this.total(items) : invoice.total,
        version: invoice.version + 1,
      });
      await manager.save(invoice);
      if (items) await this.replaceItems(manager, invoice.id, items);
      await this.writeHistory(manager, invoice.id, actor, ExpenseHistoryEvent.DRAFT_UPDATED, before, this.snapshot(invoice));
    });
    return this.getById(actorId, invoiceId);
  }

  async addDocument(actorId: string, invoiceId: string, file?: UploadedExpenseFile) {
    if (!file) throw new BadRequestException('Invoice document is required');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.mimetype)) {
      throw new BadRequestException('Only PDF, JPG, and PNG documents are supported');
    }
    const actor = await this.getActor(actorId);
    await mkdir(this.uploadDirectory, { recursive: true });
    const extension = extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    const storageName = `${randomUUID()}${extension}`;
    await writeFile(join(this.uploadDirectory, storageName), file.buffer);
    try {
      const document = await this.dataSource.transaction(async (manager) => {
        const invoice = await this.lockInvoice(manager, invoiceId);
        this.assertCanEditDraft(actor, invoice);
        const saved = await manager.save(
          manager.create(ExpenseDocument, {
            expenseInvoiceId: invoiceId,
            fileName: file.originalname.slice(0, 255),
            contentType: file.mimetype,
            fileSize: String(file.size),
            storageName,
          }),
        );
        await this.writeHistory(manager, invoiceId, actor, ExpenseHistoryEvent.DOCUMENT_UPLOADED, null, {
          documentId: saved.id,
          fileName: saved.fileName,
        });
        return saved;
      });
      return this.mapDocument(document);
    } catch (error) {
      await unlink(join(this.uploadDirectory, storageName)).catch(() => undefined);
      throw error;
    }
  }

  async removeDocument(actorId: string, invoiceId: string, documentId: string) {
    const actor = await this.getActor(actorId);
    let storageName = '';
    await this.dataSource.transaction(async (manager) => {
      const invoice = await this.lockInvoice(manager, invoiceId);
      this.assertCanEditDraft(actor, invoice);
      const document = await manager.getRepository(ExpenseDocument).findOne({
        where: { id: documentId, expenseInvoiceId: invoiceId },
      });
      if (!document) throw new NotFoundException('Invoice document not found');
      storageName = document.storageName;
      await manager.delete(ExpenseDocument, document.id);
      await this.writeHistory(manager, invoiceId, actor, ExpenseHistoryEvent.DOCUMENT_REMOVED, {
        documentId: document.id,
        fileName: document.fileName,
      }, null);
    });
    await unlink(join(this.uploadDirectory, storageName)).catch(() => undefined);
  }

  async getDocument(actorId: string, invoiceId: string, documentId: string) {
    const actor = await this.getActor(actorId);
    const invoice = await this.loadInvoice(invoiceId);
    this.assertCanView(actor, invoice);
    const document = await this.dataSource.getRepository(ExpenseDocument).findOne({
      where: { id: documentId, expenseInvoiceId: invoiceId },
    });
    if (!document) throw new NotFoundException('Invoice document not found');
    try {
      return { document, buffer: await readFile(join(this.uploadDirectory, document.storageName)) };
    } catch {
      throw new NotFoundException('Stored invoice document could not be found');
    }
  }

  async submit(actorId: string, invoiceId: string, version: number) {
    const actor = await this.getActor(actorId);
    await this.dataSource.transaction(async (manager) => {
      const invoice = await this.lockInvoice(manager, invoiceId, true);
      this.assertCanEditDraft(actor, invoice);
      this.assertVersion(invoice, version);
      if (!invoice.invoiceNumber || !invoice.invoiceDate || !invoice.vendorName) {
        throw new BadRequestException('Invoice number, date, and vendor are required');
      }
      if (!invoice.items?.length) throw new BadRequestException('At least one invoice item is required');
      if (!invoice.documents?.length) throw new BadRequestException('At least one invoice document is required');
      invoice.status = ExpenseInvoiceStatus.PENDING_REVIEW;
      invoice.submittedAt = new Date();
      invoice.rejectionReason = null;
      invoice.version += 1;
      await manager.save(invoice);
      await this.writeHistory(manager, invoice.id, actor, ExpenseHistoryEvent.SUBMITTED, {
        status: ExpenseInvoiceStatus.DRAFT,
      }, { status: invoice.status, total: invoice.total });
    });
    return this.getById(actorId, invoiceId);
  }

  async saveReviewChanges(actorId: string, invoiceId: string, dto: ExpenseReviewUpdateDto) {
    const actor = await this.getActor(actorId);
    this.assertFinancialController(actor);
    await this.dataSource.transaction(async (manager) => {
      const invoice = await this.lockInvoice(manager, invoiceId, true);
      this.assertPending(invoice);
      this.assertVersion(invoice, dto.version);
      if (dto.items) await this.assertAllocations(invoice.budgetPlanId, dto.items, manager);
      if (dto.invoiceNumber && dto.invoiceNumber !== invoice.invoiceNumber) {
        await this.assertInvoiceNumberAvailable(invoice.clubId, dto.invoiceNumber, invoice.id, manager);
      }
      const before = this.snapshot(invoice, invoice.items);
      Object.assign(invoice, {
        invoiceNumber: dto.invoiceNumber ?? invoice.invoiceNumber,
        invoiceDate: dto.invoiceDate ?? invoice.invoiceDate,
        vendorName: dto.vendorName ?? invoice.vendorName,
        description: dto.description === undefined ? invoice.description : dto.description,
        note: dto.note === undefined ? invoice.note : dto.note,
        total: dto.items ? this.total(dto.items) : invoice.total,
        version: invoice.version + 1,
      });
      await manager.save(invoice);
      if (dto.items) await this.replaceItems(manager, invoice.id, dto.items);
      await this.writeHistory(
        manager,
        invoice.id,
        actor,
        ExpenseHistoryEvent.REVIEW_CORRECTED,
        before,
        this.snapshot(invoice, dto.items),
      );
    });
    return this.getById(actorId, invoiceId);
  }

  async approve(actorId: string, invoiceId: string, version: number) {
    const actor = await this.getActor(actorId);
    this.assertFinancialController(actor);
    await this.processDecision(actor, invoiceId, version, ExpenseInvoiceStatus.APPROVED);
    return this.getById(actorId, invoiceId);
  }

  async reject(actorId: string, invoiceId: string, version: number, reason: string) {
    const actor = await this.getActor(actorId);
    this.assertFinancialController(actor);
    await this.processDecision(actor, invoiceId, version, ExpenseInvoiceStatus.REJECTED, reason);
    return this.getById(actorId, invoiceId);
  }

  async getUnplanned(actorId: string, status?: ExpenseInvoiceStatus) {
    const actor = await this.getActor(actorId);
    const builder = this.dataSource
      .getRepository(ExpenseInvoiceItem)
      .createQueryBuilder('item')
      .innerJoinAndSelect('item.invoice', 'invoice')
      .leftJoinAndSelect('invoice.club', 'club')
      .leftJoinAndSelect('invoice.submittedBy', 'submittedBy')
      .where('item.budgetPlanItemId IS NULL');
    if (status) builder.andWhere('invoice.status = :status', { status });
    if (actor.roleName === RoleName.CLUB_OWNER || actor.roleName === RoleName.CONTRIBUTOR) {
      builder.andWhere('invoice.clubId = :clubId', { clubId: actor.clubId });
      if (actor.roleName === RoleName.CONTRIBUTOR) {
        builder.andWhere('invoice.submittedById = :actorId', { actorId: actor.id });
      }
    }
    const items = await builder.orderBy('invoice.invoiceDate', 'DESC').getMany();
    return items.map((item) => ({
      id: item.id,
      invoiceId: item.expenseInvoiceId,
      invoiceNumber: item.invoice.invoiceNumber,
      clubName: item.invoice.club?.name,
      vendorName: item.invoice.vendorName,
      invoiceDate: item.invoice.invoiceDate,
      description: item.description,
      category: item.category,
      quantity: item.actualQuantity,
      unit: item.unit,
      unitPrice: item.actualUnitPrice,
      actualAmount: item.actualAmount,
      status: item.invoice.status,
    }));
  }

  private async processDecision(
    actor: User,
    invoiceId: string,
    version: number,
    status: ExpenseInvoiceStatus.APPROVED | ExpenseInvoiceStatus.REJECTED,
    reason?: string,
  ) {
    await this.dataSource.transaction(async (manager) => {
      const invoice = await this.lockInvoice(manager, invoiceId, true);
      this.assertPending(invoice);
      this.assertVersion(invoice, version);
      const now = new Date();
      invoice.status = status;
      invoice.reviewedById = actor.id;
      invoice.version += 1;
      if (status === ExpenseInvoiceStatus.APPROVED) {
        invoice.approvedAt = now;
        invoice.rejectedAt = null;
        invoice.rejectedById = null;
        invoice.rejectionReason = null;
      } else {
        invoice.rejectedAt = now;
        invoice.rejectedById = actor.id;
        invoice.rejectionReason = reason!;
      }
      await manager.save(invoice);
      await this.writeHistory(
        manager,
        invoice.id,
        actor,
        status === ExpenseInvoiceStatus.APPROVED ? ExpenseHistoryEvent.APPROVED : ExpenseHistoryEvent.REJECTED,
        { status: ExpenseInvoiceStatus.PENDING_REVIEW },
        { status, reason: reason ?? null, total: invoice.total },
        reason,
      );
    });
  }

  private async loadInvoice(invoiceId: string): Promise<ExpenseInvoice> {
    const invoice = await this.dataSource.getRepository(ExpenseInvoice).findOne({
      where: { id: invoiceId },
      relations: {
        club: true,
        submittedBy: true,
        reviewedBy: true,
        budgetPlan: { fiscalYear: true },
        items: { budgetPlanItem: true },
        documents: true,
        history: { actor: true },
      },
      order: { items: { sortOrder: 'ASC' }, history: { createdAt: 'ASC' } },
    });
    if (!invoice) throw new NotFoundException('Expense invoice not found');
    return invoice;
  }

  private async lockInvoice(manager: EntityManager, invoiceId: string, withChildren = false) {
    const invoice = await manager.findOne(ExpenseInvoice, {
      where: { id: invoiceId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!invoice) throw new NotFoundException('Expense invoice not found');
    if (withChildren) {
      invoice.items = await manager.find(ExpenseInvoiceItem, {
        where: { expenseInvoiceId: invoiceId },
        order: { sortOrder: 'ASC' },
      });
      invoice.documents = await manager.find(ExpenseDocument, {
        where: { expenseInvoiceId: invoiceId },
        order: { createdAt: 'ASC' },
      });
    }
    return invoice;
  }

  private async replaceItems(manager: EntityManager, invoiceId: string, inputs: ExpenseItemInput[]) {
    await manager.delete(ExpenseInvoiceItem, { expenseInvoiceId: invoiceId });
    if (!inputs.length) return;
    await manager.save(
      ExpenseInvoiceItem,
      inputs.map((item, index) =>
        manager.create(ExpenseInvoiceItem, {
          expenseInvoiceId: invoiceId,
          budgetPlanItemId: item.budgetPlanItemId ?? null,
          description: item.description,
          category: item.category,
          actualQuantity: String(item.actualQuantity),
          unit: item.unit,
          actualUnitPrice: this.money(item.actualUnitPrice),
          actualAmount: this.money(item.actualQuantity * item.actualUnitPrice),
          sortOrder: index,
        }),
      ),
    );
  }

  private async writeHistory(
    manager: EntityManager,
    invoiceId: string,
    actor: User,
    eventType: ExpenseHistoryEvent,
    beforeData: Record<string, unknown> | null,
    afterData: Record<string, unknown> | null,
    note?: string,
  ) {
    await manager.save(
      manager.create(ExpenseHistory, {
        expenseInvoiceId: invoiceId,
        actorId: actor.id,
        actorRole: actor.roleName ?? actor.role,
        eventType,
        beforeData,
        afterData,
        note: note ?? null,
      }),
    );
  }

  private async assertApprovedPlan(planId: string, clubId: string, manager?: EntityManager) {
    const repository: Repository<BudgetPlan> = manager
      ? manager.getRepository(BudgetPlan)
      : this.dataSource.getRepository(BudgetPlan);
    const plan = await repository.findOne({ where: { id: planId } });
    if (!plan || plan.status !== BudgetPlanStatus.APPROVED) {
      throw new BadRequestException('Expenses can only use an Approved Budget Plan');
    }
    if (plan.clubId !== clubId) throw new ForbiddenException('Budget plan does not belong to this club');
  }

  private async assertAllocations(planId: string, inputs: ExpenseItemInput[], manager?: EntityManager) {
    const ids = [...new Set(inputs.map((item) => item.budgetPlanItemId).filter((id): id is string => Boolean(id)))];
    if (!ids.length) return;
    const repository = manager
      ? manager.getRepository(BudgetPlanItem)
      : this.dataSource.getRepository(BudgetPlanItem);
    const items = await repository.find({ where: { id: In(ids) }, relations: { group: true } });
    if (items.length !== ids.length || items.some((item) => item.group.budgetPlanId !== planId)) {
      throw new BadRequestException('A Budget Plan Item does not belong to the selected plan');
    }
  }

  private async assertInvoiceNumberAvailable(
    clubId: string,
    invoiceNumber: string,
    excludeId?: string,
    manager?: EntityManager,
  ) {
    const repository = manager
      ? manager.getRepository(ExpenseInvoice)
      : this.dataSource.getRepository(ExpenseInvoice);
    const existing = await repository
      .createQueryBuilder('invoice')
      .where('invoice.clubId = :clubId', { clubId })
      .andWhere('LOWER(invoice.invoiceNumber) = LOWER(:invoiceNumber)', { invoiceNumber })
      .andWhere(excludeId ? 'invoice.id <> :excludeId' : '1=1', { excludeId })
      .getOne();
    if (existing) throw new ConflictException('Invoice number already exists for this club');
  }

  private async getActor(actorId: string): Promise<User> {
    const actor = await this.userRepository.findOne({ where: { id: actorId } });
    if (!actor) throw new UnauthorizedException('Authenticated user no longer exists');
    return actor;
  }

  private assertClubSubmitter(actor: User) {
    if (![RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(actor.roleName)) {
      throw new ForbiddenException('Only Club Owner or Contributor can record an expense');
    }
    if (!actor.clubId) throw new ForbiddenException('User is not assigned to a club');
  }

  private assertCanView(actor: User, invoice: ExpenseInvoice) {
    if ([RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER].includes(actor.roleName)) return;
    if (actor.roleName === RoleName.CLUB_OWNER && actor.clubId === invoice.clubId) return;
    if (
      actor.roleName === RoleName.CONTRIBUTOR &&
      actor.clubId === invoice.clubId &&
      actor.id === invoice.submittedById
    ) return;
    throw new ForbiddenException('You cannot view this expense invoice');
  }

  private assertCanEditDraft(actor: User, invoice: ExpenseInvoice) {
    if (invoice.status !== ExpenseInvoiceStatus.DRAFT) {
      throw new ConflictException('Only Draft invoices can be edited');
    }
    if (actor.roleName === RoleName.CLUB_OWNER && actor.clubId === invoice.clubId) return;
    if (actor.roleName === RoleName.CONTRIBUTOR && actor.id === invoice.submittedById) return;
    throw new ForbiddenException('You cannot edit this expense invoice');
  }

  private assertFinancialController(actor: User) {
    if (actor.roleName !== RoleName.FINANCIAL_CONTROLLER) {
      throw new ForbiddenException('Only Financial Controller can review expense invoices');
    }
  }

  private assertPending(invoice: ExpenseInvoice) {
    if (invoice.status !== ExpenseInvoiceStatus.PENDING_REVIEW) {
      throw new ConflictException('Another Financial Controller has already processed this invoice');
    }
  }

  private assertVersion(invoice: ExpenseInvoice, version: number) {
    if (invoice.version !== version) {
      throw new ConflictException('Invoice changed since it was opened. Refresh Invoice and try again');
    }
  }

  private applyVisibility(
    builder: ReturnType<Repository<ExpenseInvoice>['createQueryBuilder']>,
    actor: User,
    scope: 'ALL' | 'MY',
    clubId?: string,
  ) {
    if (actor.roleName === RoleName.CONTRIBUTOR) {
      builder.andWhere('invoice.submittedById = :actorId', { actorId: actor.id });
      builder.andWhere('invoice.clubId = :clubId', { clubId: actor.clubId });
    } else if (actor.roleName === RoleName.CLUB_OWNER) {
      builder.andWhere('invoice.clubId = :clubId', { clubId: actor.clubId });
      if (scope === 'MY') builder.andWhere('invoice.submittedById = :actorId', { actorId: actor.id });
    } else {
      if (clubId) builder.andWhere('invoice.clubId = :clubId', { clubId });
      if (scope === 'MY') builder.andWhere('invoice.submittedById = :actorId', { actorId: actor.id });
    }
  }

  private visibilitySql(actor: User, clubId: string | undefined, parameters: unknown[], alias: string) {
    const clauses: string[] = [];
    if (actor.roleName === RoleName.CONTRIBUTOR) {
      parameters.push(actor.id);
      clauses.push(`${alias}.submitted_by = $${parameters.length}`);
      parameters.push(actor.clubId);
      clauses.push(`${alias}.club_id = $${parameters.length}`);
    } else if (actor.roleName === RoleName.CLUB_OWNER) {
      parameters.push(actor.clubId);
      clauses.push(`${alias}.club_id = $${parameters.length}`);
    } else if (clubId) {
      parameters.push(clubId);
      clauses.push(`${alias}.club_id = $${parameters.length}`);
    }
    return clauses;
  }

  private mapInvoice(invoice: ExpenseInvoice, detailed = false) {
    const items = (invoice.items ?? []).map((item) => ({
      id: item.id,
      budgetPlanItemId: item.budgetPlanItemId,
      budgetPlanItem: item.budgetPlanItem
        ? {
            id: item.budgetPlanItem.id,
            name: item.budgetPlanItem.name,
            approvedQuantity: item.budgetPlanItem.quantity,
            approvedUnitPrice: item.budgetPlanItem.unitPrice,
            approvedAmount: item.budgetPlanItem.lineTotal,
          }
        : null,
      description: item.description,
      category: item.category,
      actualQuantity: item.actualQuantity,
      unit: item.unit,
      actualUnitPrice: item.actualUnitPrice,
      actualAmount: item.actualAmount,
      allocation: item.budgetPlanItemId ? 'PLANNED' : 'UNPLANNED',
    }));
    const base = {
      id: invoice.id,
      budgetPlanId: invoice.budgetPlanId,
      budgetPlanTitle: invoice.budgetPlan?.title,
      fiscalYear: invoice.budgetPlan?.fiscalYear?.year,
      clubId: invoice.clubId,
      clubName: invoice.club?.name,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      vendorName: invoice.vendorName,
      description: invoice.description,
      note: invoice.note,
      total: invoice.total,
      status: invoice.status,
      rejectionReason: invoice.rejectionReason,
      submittedById: invoice.submittedById,
      submittedByName: invoice.submittedBy?.name,
      reviewedById: invoice.reviewedById,
      reviewedByName: invoice.reviewedBy?.name,
      submittedAt: invoice.submittedAt,
      approvedAt: invoice.approvedAt,
      rejectedAt: invoice.rejectedAt,
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
      version: invoice.version,
      itemCount: items.length,
      unplannedItemCount: items.filter((item) => item.allocation === 'UNPLANNED').length,
      allocation: items.some((item) => item.allocation === 'UNPLANNED') ? 'CONTAINS_UNPLANNED' : 'PLANNED',
    };
    if (!detailed) return base;
    return {
      ...base,
      items,
      documents: (invoice.documents ?? []).map((document) => this.mapDocument(document)),
      history: (invoice.history ?? []).map((history) => ({
        id: history.id,
        eventType: history.eventType,
        actorName: history.actor?.name,
        actorRole: history.actorRole,
        beforeData: history.beforeData,
        afterData: history.afterData,
        note: history.note,
        createdAt: history.createdAt,
      })),
    };
  }

  private mapDocument(document: ExpenseDocument) {
    return {
      id: document.id,
      fileName: document.fileName,
      contentType: document.contentType,
      fileSize: document.fileSize,
      createdAt: document.createdAt,
    };
  }

  private total(items: ExpenseItemInput[]) {
    return this.money(items.reduce((sum, item) => sum + item.actualQuantity * item.actualUnitPrice, 0));
  }

  private money(value: number) {
    return (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);
  }

  private snapshot(invoice: ExpenseInvoice, items?: ExpenseInvoiceItem[] | ExpenseItemInput[]) {
    return {
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate,
      vendorName: invoice.vendorName,
      description: invoice.description,
      note: invoice.note,
      total: invoice.total,
      items: items?.map((item) => ({
        description: item.description,
        category: item.category,
        budgetPlanItemId: item.budgetPlanItemId ?? null,
        actualQuantity: item.actualQuantity,
        actualUnitPrice: item.actualUnitPrice,
      })),
    };
  }
}
