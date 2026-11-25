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
import { ApprovalState } from '../enums/approval-state.enum';
import { UserPayload } from '../types/user-payload';
import { isChairmanOrFc, isClubOwner, isInClub } from '../utils/role';

export type WritablePlan = { plan: BudgetPlan; fiscalYear: FiscalYear };

/**
 * Who may read / write a budget plan and everything inside it.
 * Shared by every planning module so the rules live in one place.
 *
 * Read: members of the plan's club; Chairman / FC once the plan has been submitted at least once.
 * Write: only the club owner, while the plan is editable:
 *   - DRAFT / CHANGES_REQUESTED while the fiscal year is DRAFT or PLANNING
 *   - APPROVED / OPERATING with no adjustment waiting (preparing an ADDITION), year PLANNING or OPERATING
 */
@Injectable()
export class PlanAccessService {
  constructor(
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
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

  async getReadableEvent(eventId: string, user: UserPayload): Promise<{ event: Event; plan: BudgetPlan }> {
    const event = await this.eventRepository.findOneBy({ id: eventId });
    const plan = event && (await this.planRepository.findOneBy({ id: event.budgetPlanId }));
    if (!event || !plan || !this.canReadPlan(plan, user)) throw new NotFoundException('Event not found');
    return { event, plan };
  }

  async getWritableEvent(eventId: string, user: UserPayload): Promise<WritablePlan & { event: Event }> {
    const { event, plan } = await this.getReadableEvent(eventId, user);
    const fiscalYear = await this.ensureCanWritePlan(plan, user);
    return { event, plan, fiscalYear };
  }

  /** Readable event ids among the given ones. */
  async readableEventIds(eventIds: string[], user: UserPayload): Promise<string[]> {
    if (!eventIds.length) return [];
    const events = await this.eventRepository.find({
      where: { id: In(eventIds) },
      select: { id: true, budgetPlanId: true },
    });
    const planIds = new Set(await this.readablePlanIds([...new Set(events.map((e) => e.budgetPlanId))], user));
    return events.filter((e) => planIds.has(e.budgetPlanId)).map((e) => e.id);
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
