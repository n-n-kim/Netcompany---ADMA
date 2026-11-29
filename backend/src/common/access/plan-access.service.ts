import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { BudgetPlan } from 'src/modules/budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from 'src/modules/budget-plan/enums/budget-plan-status.enum';
import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from 'src/modules/fiscal-year/enums/fiscal-year-status.enum';
import { Event } from 'src/modules/event/entities/event.entity';
import { AdhocRequest } from 'src/modules/adhoc-request/entities/adhoc-request.entity';
import { AdhocRequestStatus } from 'src/modules/adhoc-request/enums/adhoc-request-status.enum';
import { ApprovalState } from '../enums/approval-state.enum';
import { UserPayload } from '../types/user-payload';
import { isChairmanOrFc, isClubOwner, isInClub } from '../utils/role';

export type WritablePlan = { plan: BudgetPlan; fiscalYear: FiscalYear };

/** What an event belongs to: a budget plan or an ad-hoc request. */
export type EventOwner = { kind: 'PLAN' | 'ADHOC'; id: string; clubId: string; fiscalYearId: string };
export type WritableEvent = { event: Event; plan: EventOwner; fiscalYear: FiscalYear };
export type WritableAdhoc = { request: AdhocRequest; fiscalYear: FiscalYear };

const planOwner = (plan: BudgetPlan): EventOwner => ({ kind: 'PLAN', id: plan.id, clubId: plan.clubId, fiscalYearId: plan.fiscalYearId });
const adhocOwner = (request: AdhocRequest): EventOwner => ({
  kind: 'ADHOC',
  id: request.id,
  clubId: request.clubId,
  fiscalYearId: request.fiscalYearId,
});

/**
 * Who may read / write a budget plan and everything inside it.
 * Shared by every planning module so the rules live in one place.
 *
 * Read: members of the plan's club; Chairman / FC once the plan has been submitted at least once.
 * Write: only the club owner, while the plan is editable:
 *   - DRAFT / CHANGES_REQUESTED while the fiscal year is DRAFT or PLANNING
 *   - APPROVED / OPERATING with no adjustment waiting (preparing an ADDITION), year PLANNING or OPERATING
 *
 * Ad-hoc requests (events added during the operation year) follow the same idea:
 * read by the club, and by Chairman / FC once submitted; written by the club owner while
 * DRAFT / CHANGES_REQUESTED and the request's fiscal year is OPERATING.
 */
@Injectable()
export class PlanAccessService {
  constructor(
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(AdhocRequest) private readonly adhocRepository: Repository<AdhocRequest>,
  ) {}

  canReadPlan(plan: BudgetPlan, user: UserPayload): boolean {
    const isMember = isInClub(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && plan.latestSubmissionId !== null;
    return isMember || isReviewer;
  }

  async readablePlanIds(planIds: string[], user: UserPayload): Promise<string[]> {
    if (!planIds.length) return [];
    const plans = await this.planRepository.findBy({ id: In(planIds) });
    return plans.filter((plan) => this.canReadPlan(plan, user)).map((plan) => plan.id);
  }

  async getReadablePlan(planId: string, user: UserPayload): Promise<BudgetPlan> {
    const plan = await this.planRepository.findOneBy({ id: planId });
    if (!plan || !this.canReadPlan(plan, user)) throw new NotFoundException('Budget plan not found');
    return plan;
  }

  async ensureCanWritePlan(plan: BudgetPlan, user: UserPayload): Promise<FiscalYear> {
    if (!isClubOwner(user) || user.clubId !== plan.clubId) {
      throw new ForbiddenException('Only the club owner can edit this plan');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: plan.fiscalYearId });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');

    const draftLike = [BudgetPlanStatus.DRAFT, BudgetPlanStatus.CHANGES_REQUESTED].includes(plan.status);
    const draftYear = [FiscalYearStatus.DRAFT, FiscalYearStatus.PLANNING].includes(fiscalYear.status);
    const adjustable =
      [BudgetPlanStatus.APPROVED, BudgetPlanStatus.OPERATING].includes(plan.status) &&
      !plan.hasPendingAdjustment &&
      [FiscalYearStatus.PLANNING, FiscalYearStatus.OPERATING].includes(fiscalYear.status);

    if (!(draftLike && draftYear) && !adjustable) {
      throw new ConflictException(
        plan.status === BudgetPlanStatus.SUBMITTED || plan.hasPendingAdjustment
          ? 'The plan is waiting for the Chairman and cannot be edited'
          : 'This plan cannot be edited now',
      );
    }
    return fiscalYear;
  }

  async getWritablePlan(planId: string, user: UserPayload): Promise<WritablePlan> {
    const plan = await this.getReadablePlan(planId, user);
    const fiscalYear = await this.ensureCanWritePlan(plan, user);
    return { plan, fiscalYear };
  }

  // ─── ad-hoc requests ─────────────────────────────────────────────────────

  canReadAdhoc(request: AdhocRequest, user: UserPayload): boolean {
    const isMember = isInClub(user) && user.clubId === request.clubId;
    const isReviewer = isChairmanOrFc(user) && request.latestSubmissionId !== null;
    return isMember || isReviewer;
  }

  async readableAdhocIds(ids: string[], user: UserPayload): Promise<string[]> {
    if (!ids.length) return [];
    const rows = await this.adhocRepository.findBy({ id: In(ids) });
    return rows.filter((r) => this.canReadAdhoc(r, user)).map((r) => r.id);
  }

  async getReadableAdhoc(id: string, user: UserPayload): Promise<AdhocRequest> {
    const request = await this.adhocRepository.findOneBy({ id });
    if (!request || !this.canReadAdhoc(request, user)) throw new NotFoundException('Ad-hoc request not found');
    return request;
  }

  async ensureCanWriteAdhoc(request: AdhocRequest, user: UserPayload): Promise<FiscalYear> {
    if (!isClubOwner(user) || user.clubId !== request.clubId) {
      throw new ForbiddenException('Only the club owner can edit this ad-hoc request');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: request.fiscalYearId });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');
    if (fiscalYear.status !== FiscalYearStatus.OPERATING) throw new ConflictException('This fiscal year is not running any more');
    if (![AdhocRequestStatus.DRAFT, AdhocRequestStatus.CHANGES_REQUESTED].includes(request.status)) {
      throw new ConflictException(
        request.status === AdhocRequestStatus.SUBMITTED
          ? 'The ad-hoc request is waiting for the Chairman and cannot be edited'
          : 'This ad-hoc request is closed',
      );
    }
    return fiscalYear;
  }

  async getWritableAdhoc(id: string, user: UserPayload): Promise<WritableAdhoc> {
    const request = await this.getReadableAdhoc(id, user);
    const fiscalYear = await this.ensureCanWriteAdhoc(request, user);
    return { request, fiscalYear };
  }

  // ─── events (of a plan or of an ad-hoc request) ──────────────────────────

  async getReadableEvent(eventId: string, user: UserPayload): Promise<{ event: Event; plan: EventOwner }> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    if (event?.adhocRequestId) {
      const request = await this.adhocRepository.findOneBy({ id: event.adhocRequestId });
      if (!request || !this.canReadAdhoc(request, user)) throw new NotFoundException('Event not found');
      return { event, plan: adhocOwner(request) };
    }
    const plan = event?.budgetPlanId ? await this.planRepository.findOneBy({ id: event.budgetPlanId }) : null;
    if (!event || !plan || !this.canReadPlan(plan, user)) throw new NotFoundException('Event not found');
    return { event, plan: planOwner(plan) };
  }

  async getWritableEvent(eventId: string, user: UserPayload): Promise<WritableEvent> {
    const { event, plan } = await this.getReadableEvent(eventId, user);
    if (plan.kind === 'ADHOC') {
      const { fiscalYear } = await this.getWritableAdhoc(plan.id, user);
      return { event, plan, fiscalYear };
    }
    const fiscalYear = await this.ensureCanWritePlan(await this.planRepository.findOneByOrFail({ id: plan.id }), user);
    return { event, plan, fiscalYear };
  }

  /** Readable event ids among the given ones. */
  async readableEventIds(eventIds: string[], user: UserPayload): Promise<string[]> {
    if (!eventIds.length) return [];
    const events = await this.eventRepository.find({
      where: { id: In(eventIds) },
      select: { id: true, budgetPlanId: true, adhocRequestId: true },
    });
    const ids = (pick: (e: Event) => string | null) => [...new Set(events.map(pick).filter((x): x is string => Boolean(x)))];
    const planIds = new Set(await this.readablePlanIds(ids((e) => e.budgetPlanId), user));
    const adhocIds = new Set(await this.readableAdhocIds(ids((e) => e.adhocRequestId), user));
    return events
      .filter((e) => (e.budgetPlanId && planIds.has(e.budgetPlanId)) || (e.adhocRequestId && adhocIds.has(e.adhocRequestId)))
      .map((e) => e.id);
  }

  /** Readable submissions (rounds of plans or of ad-hoc requests) among the given ones. */
  async readableSubmissionIds(rows: Array<{ id: string; budgetPlanId: string | null; adhocRequestId: string | null }>, user: UserPayload) {
    const ids = (pick: (r: (typeof rows)[number]) => string | null) => [...new Set(rows.map(pick).filter((x): x is string => Boolean(x)))];
    const planIds = new Set(await this.readablePlanIds(ids((r) => r.budgetPlanId), user));
    const adhocIds = new Set(await this.readableAdhocIds(ids((r) => r.adhocRequestId), user));
    return rows
      .filter((r) => (r.budgetPlanId && planIds.has(r.budgetPlanId)) || (r.adhocRequestId && adhocIds.has(r.adhocRequestId)))
      .map((r) => r.id);
  }

  /** The club a submission belongs to (read access checked). */
  async getSubmissionOwner(submission: { budgetPlanId: string | null; adhocRequestId: string | null }, user: UserPayload): Promise<EventOwner> {
    if (submission.adhocRequestId) return adhocOwner(await this.getReadableAdhoc(submission.adhocRequestId, user));
    return planOwner(await this.getReadablePlan(submission.budgetPlanId!, user));
  }

  /** List endpoints of child resources must be narrowed by a parent (or ids): rule 4 of AGENTS.md. */
  requireParentFilter(present: boolean, names: string): void {
    if (!present) throw new BadRequestException(`${names} is required`);
  }

  /** Editing a row of the approved baseline moves it into the next ADDITION. */
  static markModified(row: { approvalState: ApprovalState }): void {
    if (row.approvalState === ApprovalState.APPROVED) row.approvalState = ApprovalState.MODIFIED;
  }

  /** Agenda / assignments / dates are part of the event: changing them on an approved event makes it MODIFIED. */
  static async touchEvent(manager: EntityManager, event: Event): Promise<void> {
    if (event.approvalState !== ApprovalState.APPROVED) return;
    event.approvalState = ApprovalState.MODIFIED;
    await manager.getRepository(Event).update({ id: event.id }, { approvalState: ApprovalState.MODIFIED });
  }
}
