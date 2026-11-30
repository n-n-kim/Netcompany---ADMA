import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, IsNull, In, FindOptionsWhere } from 'typeorm';
import { PlanDataService } from 'src/common/access/plan-data.service';
import { planBudget } from 'src/common/budget/budget';
import { currentYear } from 'src/common/utils/fiscal-year';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { ItemSelection } from '../../item-selection/entities/item-selection.entity';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { ExpenseDashboardQuery } from '../dto/queries/expense-dashboard.dto';
import { RoleName } from 'src/common/enums/role-name.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { AnnualPurchaseItem } from '../../annual-purchase/entities/annual-purchase-item.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { Club } from '../../club/entities/club.entity';
import { Event } from '../../event/entities/event.entity';
import { ItemCategory } from '../../item-category/entities/item-category.entity';
import { Item } from '../../item/entities/item.entity';
import { User } from '../../user/entities/user.entity';
import { ExpenseInvoiceListQuery } from '../dto/queries/expense-invoice-list.dto';
import { CreateExpenseBody } from '../dto/requests/create-expense.dto';
import { UpdateExpenseBody } from '../dto/requests/update-expense.dto';
import { ExpenseHistory } from '../entities/expense-history.entity';
import { ExpenseInvoiceItem } from '../entities/expense-invoice-item.entity';
import { ExpenseInvoice } from '../entities/expense-invoice.entity';
import { ExpenseStatus } from '../enums/expense-status.enum';
import { ExpenseInvoiceItemRepository } from '../repositories/expense-invoice-item.repository';
import { ExpenseInvoiceRepository } from '../repositories/expense-invoice.repository';
import { NotificationService } from '../../notification/services/notification.service';

@Injectable()
export class ExpenseService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly invoiceRepository: ExpenseInvoiceRepository,
    private readonly lineRepository: ExpenseInvoiceItemRepository,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(ItemCategory) private readonly categoryRepository: Repository<ItemCategory>,
    @InjectRepository(AnnualPurchaseItem) private readonly annualRepository: Repository<AnnualPurchaseItem>,
    @InjectRepository(ExpenseHistory) private readonly historyRepository: Repository<ExpenseHistory>,
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    @InjectRepository(ItemSelection) private readonly selectionRepository: Repository<ItemSelection>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    private readonly planData: PlanDataService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAll(query: ExpenseInvoiceListQuery, user: UserPayload): Promise<PaginationResult<ExpenseInvoice>> {
    const where = buildWhere<ExpenseInvoice>(query, {
      idLists: ['budgetPlanId', 'clubId', 'submittedById', 'reviewedById'],
      equals: ['invoiceNumber', 'invoiceDate', 'vendorName', 'description', 'note', 'total', 'status', 'version', 'rejectionReason'],
    });
    if (query.submittedAt) where.submittedAt = new Date(query.submittedAt);
    if (query.reviewedAt) where.reviewedAt = new Date(query.reviewedAt);
    if (user.roleName === RoleName.CLUB_OWNER) where.clubId = user.clubId ?? IsNull();
    else if (user.roleName === RoleName.CONTRIBUTOR) {
      where.clubId = user.clubId ?? IsNull();
      where.submittedById = user.userId;
    } else if (![RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER].includes(user.roleName)) where.id = In([]);
    return this.invoiceRepository.findWithPagination({ where, order: { invoiceDate: 'DESC', createdAt: 'DESC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string, user: UserPayload): Promise<ExpenseInvoice> {
    const invoice = await this.invoiceRepository.findOneBy({ id });
    if (!invoice || !this.canRead(invoice, user)) throw new NotFoundException('Expense invoice not found');
    return invoice;
  }

  async items(invoiceId: string, user: UserPayload): Promise<ExpenseInvoiceItem[]> {
    await this.findOne(invoiceId, user);
    return this.lineRepository.find({ where: { expenseInvoiceId: invoiceId }, order: { createdAt: 'ASC' } });
  }

  async history(invoiceId: string, user: UserPayload): Promise<ExpenseHistory[]> {
    await this.findOne(invoiceId, user);
    return this.historyRepository.find({ where: { expenseInvoiceId: invoiceId }, order: { createdAt: 'ASC' } });
  }

  async create(body: CreateExpenseBody, user: UserPayload): Promise<ExpenseInvoice> {
    this.ensureRecorder(user);
    const plan = await this.getOperationalPlan(body.budgetPlanId, user);
    const lines = await this.validateLines(plan.id, body.items);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const total = this.total(lines);
        const invoice = await manager.getRepository(ExpenseInvoice).save(manager.getRepository(ExpenseInvoice).create({
          budgetPlanId: plan.id, clubId: plan.clubId, submittedById: user.userId,
          reviewedById: null, invoiceNumber: body.invoiceNumber, invoiceDate: body.invoiceDate,
          vendorName: body.vendorName, description: body.description ?? null, note: body.note ?? null,
          total, status: ExpenseStatus.DRAFT, version: 1, submittedAt: null, reviewedAt: null, rejectionReason: null,
        }));
        await manager.getRepository(ExpenseInvoiceItem).save(lines.map((line) => manager.getRepository(ExpenseInvoiceItem).create({ ...line, expenseInvoiceId: invoice.id })));
        await manager.getRepository(ExpenseHistory).save({ expenseInvoiceId: invoice.id, actorId: user.userId, eventType: 'CREATED', beforeData: null, afterData: { status: invoice.status, total }, note: null });
        return invoice;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Invoice name already exists in this club');
      throw error;
    }
  }

  async update(id: string, body: UpdateExpenseBody, user: UserPayload): Promise<ExpenseInvoice> {
    const current = await this.findOne(id, user);
    this.ensureEditor(current, user);
    if (current.status !== ExpenseStatus.DRAFT && current.status !== ExpenseStatus.REJECTED) throw new ConflictException('Only draft or rejected invoices can be edited');
    if (body.version !== current.version) throw new ConflictException('Invoice was changed by another user; reload and try again');
    const lines = body.items ? await this.validateLines(current.budgetPlanId, body.items) : null;
    return this.dataSource.transaction(async (manager) => {
      const before = { status: current.status, total: current.total, version: current.version };
      Object.assign(current, {
        invoiceNumber: body.invoiceNumber ?? current.invoiceNumber, invoiceDate: body.invoiceDate ?? current.invoiceDate,
        vendorName: body.vendorName ?? current.vendorName, description: body.description === undefined ? current.description : body.description,
        note: body.note === undefined ? current.note : body.note, total: lines ? this.total(lines) : current.total,
        status: ExpenseStatus.DRAFT, rejectionReason: null, version: current.version + 1,
      });
      await manager.getRepository(ExpenseInvoice).save(current);
      if (lines) {
        await manager.getRepository(ExpenseInvoiceItem).softDelete({ expenseInvoiceId: current.id });
        await manager.getRepository(ExpenseInvoiceItem).save(lines.map((line) => manager.getRepository(ExpenseInvoiceItem).create({ ...line, expenseInvoiceId: current.id })));
      }
      await manager.getRepository(ExpenseHistory).save({ expenseInvoiceId: current.id, actorId: user.userId, eventType: 'UPDATED', beforeData: before, afterData: { status: current.status, total: current.total, version: current.version }, note: null });
      return current;
    });
  }

  async submit(id: string, user: UserPayload): Promise<ExpenseInvoice> {
    const invoice = await this.findOne(id, user);
    this.ensureEditor(invoice, user);
    if (![ExpenseStatus.DRAFT, ExpenseStatus.REJECTED].includes(invoice.status)) throw new ConflictException('Invoice is not ready to submit');
    const submitted = await this.transition(invoice, ExpenseStatus.PENDING_REVIEW, user, null);
    await this.notificationService.onExpenseSubmitted(submitted, user);
    return submitted;
  }

  async approve(id: string, user: UserPayload): Promise<ExpenseInvoice> {
    this.ensureFinancialController(user);
    const invoice = await this.findOne(id, user);
    if (invoice.status !== ExpenseStatus.PENDING_REVIEW) throw new ConflictException('Only pending invoices can be approved');
    return this.transition(invoice, ExpenseStatus.APPROVED, user, null);
  }

  async reject(id: string, reason: string, user: UserPayload): Promise<ExpenseInvoice> {
    this.ensureFinancialController(user);
    const invoice = await this.findOne(id, user);
    if (invoice.status !== ExpenseStatus.PENDING_REVIEW) throw new ConflictException('Only pending invoices can be rejected');
    return this.transition(invoice, ExpenseStatus.REJECTED, user, reason);
  }

  async reference(budgetPlanId: string, user: UserPayload) {
    const plan = await this.getOperationalPlan(budgetPlanId, user, true);
    const content = await this.planData.load(plan.id);
    const totals = this.planData.budget(content);
    return {
      plan,
      events: content.events.map((event) => ({ ...event, budget: totals.byEvent[event.id] ?? 0 })),
      categories: content.categories,
      items: content.items.map((item) => ({ ...item, budget: totals.byItem[item.id] ?? 0 })),
      annualPurchases: content.annualPurchases.map((item) => ({ ...item, budget: item.unitPrice * item.quantity })),
    };
  }

  /**
   * Calculation: budget vs spending of the plans in scope (one fiscal year, or one plan).
   * Everything is loaded in a few batched queries for all plans at once (no per-plan loop),
   * and only what the money needs (events, items, sessions, selections, categories, annual purchases).
   */
  async dashboard(query: ExpenseDashboardQuery, user: UserPayload) {
    const { page, limit } = query;
    let fiscalYearId = query.fiscalYearId;
    if (!query.budgetPlanId && !fiscalYearId) {
      fiscalYearId = (await this.fiscalYearRepository.findOne({ where: { year: currentYear() }, select: { id: true } }))?.id;
    }
    const plans = await this.scopedOperationalPlans(query.budgetPlanId, user, fiscalYearId);
    const planIds = plans.map((p) => p.id);
    const none = { page, limit, total: 0, totalPages: 0 };
    if (!planIds.length) {
      return {
        fiscalYearId: fiscalYearId ?? null,
        summary: { approvedBudget: 0, actualSpending: 0, remaining: 0, pendingCount: 0, unplannedSpending: 0 },
        events: [],
        eventsPagination: none,
        categories: [],
        recentInvoices: [],
        plans: [],
      };
    }

    const [invoices, events, annual, clubs] = await Promise.all([
      this.invoiceRepository.findBy({ budgetPlanId: In(planIds) }),
      this.eventRepository.find({ where: { budgetPlanId: In(planIds) }, select: { id: true, budgetPlanId: true, title: true, expectedParticipants: true }, order: { startDate: 'ASC', createdAt: 'ASC' } }),
      this.annualRepository.find({ where: { budgetPlanId: In(planIds) }, select: { id: true, budgetPlanId: true, unitPrice: true, quantity: true } }),
      this.clubRepository.findBy({ id: In([...new Set(plans.map((p) => p.clubId))]) }),
    ]);
    const eventIds = events.map((e) => e.id);
    const approved = invoices.filter((i) => i.status === ExpenseStatus.APPROVED);
    const [items, categories, occurrences, lines] = await Promise.all([
      eventIds.length ? this.itemRepository.find({ where: { eventId: In(eventIds) }, select: { id: true, eventId: true, categoryId: true, unitPrice: true, quantity: true, quantityMode: true } }) : [],
      eventIds.length ? this.categoryRepository.find({ where: { eventId: In(eventIds) }, select: { id: true, eventId: true, name: true } }) : [],
      eventIds.length ? this.occurrenceRepository.find({ where: { eventId: In(eventIds) }, select: { id: true, eventId: true, occurrenceDate: true, status: true } }) : [],
      approved.length ? this.lineRepository.findBy({ expenseInvoiceId: In(approved.map((i) => i.id)) }) : [],
    ]);
    const selections = items.length
      ? await this.selectionRepository.find({ where: { itemId: In(items.map((i) => i.id)) }, select: { itemId: true, occurrenceId: true, quantityOverride: true } })
      : [];

    const clubNames = new Map(clubs.map((c) => [c.id, c.name]));
    const group = <T>(rows: T[], key: (row: T) => string) => {
      const map = new Map<string, T[]>();
      for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row]);
      return map;
    };
    const eventsByPlan = group(events, (e) => e.budgetPlanId!);
    const annualByPlan = group(annual, (a) => a.budgetPlanId);
    const itemsByEvent = group(items, (i) => i.eventId);
    const occurrencesByEvent = group(occurrences, (o) => o.eventId);
    const selectionsByItem = group(selections, (s) => s.itemId);
    const categoriesByEvent = group(categories, (c) => c.eventId);
    // approved spending per planned item
    const spentByItem = new Map<string, number>();
    for (const line of lines) if (line.itemId) spentByItem.set(line.itemId, (spentByItem.get(line.itemId) ?? 0) + line.actualAmount);

    const eventRows: Array<Record<string, unknown>> = [];
    const categorySpend = new Map<string, { budget: number; spent: number }>();
    let approvedBudget = 0;
    for (const plan of plans) {
      const planEvents = eventsByPlan.get(plan.id) ?? [];
      const planItems = planEvents.flatMap((e) => itemsByEvent.get(e.id) ?? []);
      const budget = planBudget(
        planEvents,
        planEvents.flatMap((e) => occurrencesByEvent.get(e.id) ?? []),
        planItems,
        planItems.flatMap((i) => selectionsByItem.get(i.id) ?? []),
        annualByPlan.get(plan.id) ?? [],
      );
      approvedBudget += plan.approvedTotal ?? budget.grandTotal;
      for (const event of planEvents) {
        const eventItems = itemsByEvent.get(event.id) ?? [];
        const spentItems = eventItems.filter((i) => spentByItem.has(i.id));
        const spent = spentItems.reduce((sum, i) => sum + spentByItem.get(i.id)!, 0);
        const planned = budget.byEvent[event.id] ?? 0;
        eventRows.push({ budgetPlanId: plan.id, clubId: plan.clubId, clubName: clubNames.get(plan.clubId) ?? 'Club', eventId: event.id, title: event.title, budget: planned, spent, remaining: planned - spent, itemsSpent: spentItems.length, itemCount: eventItems.length });
        for (const category of categoriesByEvent.get(event.id) ?? []) {
          const row = categorySpend.get(category.name) ?? { budget: 0, spent: 0 };
          row.budget += budget.byCategory[category.id] ?? 0;
          row.spent += eventItems.filter((i) => i.categoryId === category.id).reduce((sum, i) => sum + (spentByItem.get(i.id) ?? 0), 0);
          categorySpend.set(category.name, row);
        }
      }
    }
    const actualSpending = approved.reduce((sum, invoice) => sum + invoice.total, 0);
    return {
      fiscalYearId: fiscalYearId ?? null,
      summary: { approvedBudget, actualSpending, remaining: approvedBudget - actualSpending, pendingCount: invoices.filter((i) => i.status === ExpenseStatus.PENDING_REVIEW).length, unplannedSpending: lines.filter((l) => !l.itemId && !l.annualPurchaseItemId).reduce((sum, l) => sum + l.actualAmount, 0) },
      events: eventRows.slice((page - 1) * limit, page * limit),
      eventsPagination: { page, limit, total: eventRows.length, totalPages: Math.ceil(eventRows.length / limit) },
      categories: [...categorySpend.entries()].map(([name, value]) => ({ name, ...value, remaining: value.budget - value.spent })),
      recentInvoices: invoices.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 10),
      plans: plans.map((p) => ({ id: p.id, code: p.code, clubId: p.clubId, clubName: clubNames.get(p.clubId) ?? 'Club' })),
    };
  }

  private async transition(invoice: ExpenseInvoice, status: ExpenseStatus, user: UserPayload, reason: string | null) {
    return this.dataSource.transaction(async (manager) => {
      const before = { status: invoice.status, version: invoice.version };
      invoice.status = status;
      invoice.version += 1;
      invoice.rejectionReason = reason;
      if (status === ExpenseStatus.PENDING_REVIEW) invoice.submittedAt = new Date();
      else { invoice.reviewedAt = new Date(); invoice.reviewedById = user.userId; }
      await manager.getRepository(ExpenseInvoice).save(invoice);
      await manager.getRepository(ExpenseHistory).save({ expenseInvoiceId: invoice.id, actorId: user.userId, eventType: status, beforeData: before, afterData: { status, version: invoice.version }, note: reason });
      return invoice;
    });
  }

  private async validateLines(planId: string, rows: CreateExpenseBody['items']) {
    const itemIds = rows.flatMap((r) => r.itemId ? [r.itemId] : []);
    const annualIds = rows.flatMap((r) => r.annualPurchaseItemId ? [r.annualPurchaseItemId] : []);
    const items = itemIds.length ? await this.itemRepository.findBy({ id: In(itemIds) }) : [];
    const events = items.length ? await this.eventRepository.findBy({ id: In([...new Set(items.map((i) => i.eventId))]) }) : [];
    const annual = annualIds.length ? await this.annualRepository.findBy({ id: In(annualIds) }) : [];
    if (items.some((item) => !events.some((event) => event.id === item.eventId && event.budgetPlanId === planId)) || annual.some((item) => item.budgetPlanId !== planId) || items.length !== new Set(itemIds).size || annual.length !== new Set(annualIds).size) throw new BadRequestException('A planned item does not belong to this budget plan');
    return rows.map((row) => ({ itemId: row.itemId ?? null, annualPurchaseItemId: row.annualPurchaseItemId ?? null, description: row.description, categoryName: row.categoryName ?? null, actualQuantity: row.actualQuantity, unit: row.unit ?? null, actualUnitPrice: row.actualUnitPrice, actualAmount: Math.round(row.actualQuantity * row.actualUnitPrice * 100) / 100 }));
  }

  private async scopedOperationalPlans(id: string | undefined, user: UserPayload, fiscalYearId?: string): Promise<BudgetPlan[]> {
    const where: FindOptionsWhere<BudgetPlan> = { status: In([BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED]) };
    if (id) where.id = id;
    else if (fiscalYearId) where.fiscalYearId = fiscalYearId;
    if ([RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(user.roleName)) where.clubId = user.clubId ?? IsNull();
    return this.planRepository.find({ where, order: { code: 'ASC' } });
  }

  private async getOperationalPlan(id: string, user: UserPayload, readOnly = false): Promise<BudgetPlan> {
    const plan = await this.planRepository.findOneBy({ id });
    if (!plan || ![BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED].includes(plan.status)) throw new NotFoundException('Approved or operating budget plan not found');
    if ([RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(user.roleName) && user.clubId !== plan.clubId) throw new NotFoundException('Budget plan not found');
    if (!readOnly && plan.status === BudgetPlanStatus.CLOSED) throw new ConflictException('Closed plans are read-only');
    return plan;
  }

  private canRead(invoice: ExpenseInvoice, user: UserPayload) {
    if ([RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER].includes(user.roleName)) return true;
    if (user.clubId !== invoice.clubId) return false;
    return user.roleName === RoleName.CLUB_OWNER || invoice.submittedById === user.userId;
  }
  private ensureRecorder(user: UserPayload) { if (![RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(user.roleName) || !user.clubId) throw new ForbiddenException('Only club members can record expenses'); }
  private ensureEditor(invoice: ExpenseInvoice, user: UserPayload) { this.ensureRecorder(user); if (invoice.clubId !== user.clubId || (user.roleName === RoleName.CONTRIBUTOR && invoice.submittedById !== user.userId)) throw new ForbiddenException('You cannot edit this invoice'); }
  private ensureFinancialController(user: UserPayload) { if (user.roleName !== RoleName.FINANCIAL_CONTROLLER) throw new ForbiddenException('Only the Financial Controller can review expenses'); }
  private total(lines: Array<{ actualAmount: number }>) { return Math.round(lines.reduce((sum, line) => sum + line.actualAmount, 0) * 100) / 100; }
}
