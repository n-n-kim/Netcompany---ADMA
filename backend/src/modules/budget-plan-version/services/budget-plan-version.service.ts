import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { BudgetPlanVersion } from '../entities/budget-plan-version.entity';
import { BudgetPlanVersionRepository } from '../repositories/budget-plan-version.repository';
import { BudgetPlanRepository } from '../../budget-plan/repositories/budget-plan.repository';

import { UserRepository } from '../../user/repositories/user.repository';
import { FiscalYearRepository } from '../../fiscal-year/repositories/fiscal-year.repository';
import { RoleName } from 'src/common/enums/role-name.enum';
import { JwtPayload } from '../../auth/auth.service';
import { BudgetPlanVersionStatus } from '../enums/budget-plan-version-status.enum';
import { SubmissionReason } from '../enums/submission-reason.enum';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { CreateVersionCloneDto } from '../dtos/requests/create-version-clone.dto';
import { SubmitVersionDto } from '../dtos/requests/submit-version.dto';
import {
  VersionItemResponseDto,
  VersionDetailResponseDto,
  VersionSummaryResponseDto,
  VersionDiffResponseDto,
  VersionValidationResponseDto,
} from '../dtos/responses/version-responses.dto';
import { generateSessions } from 'src/common/utils/session-generator';
import { BudgetCalculator, EventData } from 'src/common/utils/budget-calculator';

@Injectable()
export class BudgetPlanVersionService {
  constructor(
    private readonly versionRepository: BudgetPlanVersionRepository,
    private readonly planRepository: BudgetPlanRepository,
    private readonly userRepository: UserRepository,
    private readonly fiscalYearRepository: FiscalYearRepository,
    private readonly dataSource: DataSource,
  ) {}

  private async getUserClubId(user: JwtPayload): Promise<string | null> {
    const dbUser = await this.userRepository.findOne({ where: { id: user.sub } as any });
    return dbUser?.clubId || null;
  }

  private isClubOwner(user: JwtPayload): boolean {
    return user.roleName === RoleName.CLUB_OWNER;
  }

  private async assertEditableDraft(versionId: string, user: JwtPayload): Promise<{ version: any; plan: any }> {
    const version = await this.versionRepository.findOne({
      where: { id: versionId } as any,
    });
    if (!version) {
      throw new NotFoundException('Version not found');
    }

    const plan = await this.planRepository.findOne({
      where: { id: version.budgetPlanId } as any,
      relations: ['fiscalYear'],
    });
    if (!plan) {
      throw new NotFoundException('Budget plan not found');
    }

    const userClubId = await this.getUserClubId(user);
    if (!this.isClubOwner(user) || plan.clubId !== userClubId) {
      throw new ForbiddenException('Only the Club Owner of this club can edit this plan');
    }

    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('This version is immutable because it is not in DRAFT status');
    }

    if (plan.fiscalYear?.submissionDeadlineDate) {
      const now = new Date();
      if (now > new Date(plan.fiscalYear.submissionDeadlineDate)) {
        throw new ConflictException('The submission deadline for this fiscal year has passed');
      }
    }

    return { version, plan };
  }

  // ─── 1. Get Versions of Plan ───────────────────────────────────────────────
  async getVersions(planId: string, user: JwtPayload): Promise<VersionItemResponseDto[]> {
    const plan = await this.planRepository.findOne({ where: { id: planId } as any });
    if (!plan) throw new NotFoundException('Budget plan not found');

    const userClubId = await this.getUserClubId(user);
    const isCO = this.isClubOwner(user);

    if (isCO && plan.clubId !== userClubId) {
      throw new NotFoundException('Budget plan not found');
    }

    const qb = this.versionRepository
      .createQueryBuilder('v')
      .leftJoinAndSelect('v.submitter', 'submitter')
      .where('v.budget_plan_id = :planId', { planId });

    if (!isCO) {
      // Chairman and Financial Controller do not see drafts
      qb.andWhere('v.status != :draftStatus', { draftStatus: BudgetPlanVersionStatus.DRAFT });
    }

    qb.orderBy('v.version_no', 'DESC', 'NULLS FIRST').addOrderBy('v.created_at', 'DESC');

    const versions = await qb.getMany();
    return versions.map((v) => ({
      id: v.id,
      budgetPlanId: v.budgetPlanId,
      versionNo: v.versionNo,
      status: v.status,
      parentVersionId: v.parentVersionId,
      submissionReason: v.submissionReason,
      changeSummary: v.changeSummary,
      submittedBy: v.submittedBy,
      submitterName: v.submitter?.name,
      submittedAt: v.submittedAt,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    }));
  }

  // ─── 2. Get Version Detail ─────────────────────────────────────────────────
  async getVersionDetail(versionId: string, user: JwtPayload): Promise<VersionDetailResponseDto> {
    const version = await this.versionRepository.findOne({
      where: { id: versionId } as any,
      relations: ['submitter'],
    });
    if (!version) throw new NotFoundException('Version not found');

    const plan = await this.planRepository.findOne({ where: { id: version.budgetPlanId } as any });
    if (!plan) throw new NotFoundException('Budget plan not found');

    const userClubId = await this.getUserClubId(user);
    const isCO = this.isClubOwner(user);

    if (isCO && plan.clubId !== userClubId) {
      throw new NotFoundException('Version not found');
    }
    if (!isCO && version.status === BudgetPlanVersionStatus.DRAFT) {
      throw new NotFoundException('Version not found');
    }

    // Load events of version
    const eventsRows = await this.dataSource.query(
      `
      SELECT e.*, rr.frequency, rr.interval, rr.by_weekday, rr.by_month_day,
             rr.active_from_month, rr.active_to_month, rr.series_start_date, rr.series_end_date,
             rr.session_start_time, rr.session_duration_minutes, rr.timezone,
             rr.occurrence_count
      FROM event e
      LEFT JOIN recurrence_rule rr ON rr.event_id = e.id
      WHERE e.budget_plan_version_id = $1
      ORDER BY e.sort_order ASC, e.created_at ASC
      `,
      [versionId],
    );

    const eventsData: any[] = [];
    let grandTotal = 0;

    for (const er of eventsRows) {
      const excRows = await this.dataSource.query(
        `SELECT * FROM recurrence_exception WHERE event_id = $1`,
        [er.id],
      );
      const itemsRows = await this.dataSource.query(
        `SELECT * FROM event_item WHERE event_id = $1 ORDER BY sort_order ASC`,
        [er.id],
      );
      const poiRows = await this.dataSource.query(
        `SELECT * FROM planned_occurrence_item WHERE event_id = $1`,
        [er.id],
      );

      const sessions = er.series_start_date
        ? generateSessions(
            {
              frequency: er.frequency,
              interval: er.interval,
              byWeekday: er.by_weekday,
              byMonthDay: er.by_month_day,
              activeFromMonth: er.active_from_month,
              activeToMonth: er.active_to_month,
              seriesStartDate: er.series_start_date,
              seriesEndDate: er.series_end_date,
              sessionStartTime: er.session_start_time,
              sessionDurationMinutes: er.session_duration_minutes,
              timezone: er.timezone,
            },
            excRows.map((x: any) => ({
              originalDate: x.original_date,
              type: x.type,
              overrideDate: x.override_date,
              overrideSessionStartTime: x.override_session_start_time,
              overrideDurationMinutes: x.override_duration_minutes,
            })),
          )
        : [];

      const budgetRes = BudgetCalculator.calculateEventBudget({
        id: er.id,
        expectedParticipants: er.expected_participants,
        items: itemsRows.map((it: any) => ({
          id: it.id,
          breakdownId: it.breakdown_id,
          dependsOnParticipant: it.depends_on_participant,
          quantity: it.quantity,
          unitPrice: it.unit_price,
        })),
        sessions,
        plannedOccurrenceItems: poiRows.map((p: any) => ({
          eventItemId: p.event_item_id,
          originalDate: p.original_date instanceof Date ? p.original_date.toISOString().slice(0, 10) : String(p.original_date),
          isIncluded: p.is_included,
        })),
      });

      eventsData.push({
        id: er.id,
        identityId: er.event_identity_id,
        title: er.title,
        location: er.location,
        expectedParticipants: er.expected_participants,
        scheduleSummary: `${er.frequency || 'ONCE'} (${sessions.length} sessions)`,
        sessionCount: sessions.length,
        totalAmount: budgetRes.eventTotal,
      });

      grandTotal += budgetRes.eventTotal;
    }

    // Load annual purchases
    const annualRows = await this.dataSource.query(
      `SELECT * FROM annual_purchase_item WHERE budget_plan_version_id = $1 ORDER BY sort_order ASC`,
      [versionId],
    );

    const annualPurchases = annualRows.map((a: any) => {
      const lineCost = Math.round(Number(a.quantity) * Number(a.unit_price));
      grandTotal += lineCost;
      return {
        id: a.id,
        lineageId: a.lineage_id,
        name: a.name,
        quantity: Number(a.quantity),
        unitPrice: Number(a.unit_price),
        totalAmount: lineCost,
      };
    });

    return {
      id: version.id,
      budgetPlanId: version.budgetPlanId,
      versionNo: version.versionNo,
      status: version.status,
      parentVersionId: version.parentVersionId,
      submissionReason: version.submissionReason,
      changeSummary: version.changeSummary,
      submittedBy: version.submittedBy,
      submitterName: version.submitter?.name,
      submittedAt: version.submittedAt,
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
      events: eventsData,
      annualPurchases,
      grandTotal,
    };
  }

  // ─── 3. Create Version Clone (Bản sửa) ──────────────────────────────────────
  async createVersionClone(
    planId: string,
    dto: CreateVersionCloneDto,
    user: JwtPayload,
  ): Promise<VersionItemResponseDto> {
    const plan = await this.planRepository.findOne({
      where: { id: planId } as any,
      relations: ['fiscalYear'],
    });
    if (!plan) throw new NotFoundException('Budget plan not found');

    const userClubId = await this.getUserClubId(user);
    if (!this.isClubOwner(user) || plan.clubId !== userClubId) {
      throw new ForbiddenException('Only the Club Owner of this club can clone a version');
    }

    // 1. Must not have an existing draft
    const existingDraft = await this.versionRepository.findOne({
      where: { budgetPlanId: planId, status: BudgetPlanVersionStatus.DRAFT } as any,
    });
    if (existingDraft) {
      throw new ConflictException('This plan already has an active DRAFT version');
    }

    // 2. Determine source version
    let sourceVersionId = dto.sourceVersionId || plan.latestSubmittedVersionId;
    if (!sourceVersionId) {
      throw new ConflictException('No submitted version exists to clone from');
    }

    const sourceVersion = await this.versionRepository.findOne({
      where: { id: sourceVersionId, budgetPlanId: planId } as any,
    });
    if (!sourceVersion || sourceVersion.status === BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('Source version must be a submitted version of this plan');
    }

    return this.dataSource.transaction(async (manager: EntityManager) => {
      // Create new draft version
      const insertedV = await manager.query(
        `
        INSERT INTO budget_plan_version (budget_plan_id, version_no, status, parent_version_id, created_at, updated_at)
        VALUES ($1, NULL, 'DRAFT', $2, now(), now())
        RETURNING *
        `,
        [planId, sourceVersion.id],
      );
      const newVersion = insertedV[0];

      // Clone events
      const oldEvents = await manager.query(
        `SELECT * FROM event WHERE budget_plan_version_id = $1 ORDER BY sort_order ASC`,
        [sourceVersion.id],
      );

      for (const ev of oldEvents) {
        const insEv = await manager.query(
          `
          INSERT INTO event (budget_plan_version_id, event_identity_id, title, description, avatar_url, location, expected_participants, sort_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING id
          `,
          [
            newVersion.id,
            ev.event_identity_id,
            ev.title,
            ev.description,
            ev.avatar_url,
            ev.location,
            ev.expected_participants,
            ev.sort_order,
          ],
        );
        const newEventId = insEv[0].id;

        // Clone recurrence_rule
        const oldRule = await manager.query(
          `SELECT * FROM recurrence_rule WHERE event_id = $1`,
          [ev.id],
        );
        if (oldRule.length > 0) {
          const r = oldRule[0];
          await manager.query(
            `
            INSERT INTO recurrence_rule (event_id, frequency, "interval", by_weekday, by_month_day, active_from_month, active_to_month, series_start_date, series_end_date, session_start_time, session_duration_minutes, timezone, occurrence_count, first_occurrence_at, last_occurrence_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            `,
            [
              newEventId,
              r.frequency,
              r.interval,
              r.by_weekday,
              r.by_month_day,
              r.active_from_month,
              r.active_to_month,
              r.series_start_date,
              r.series_end_date,
              r.session_start_time,
              r.session_duration_minutes,
              r.timezone,
              r.occurrence_count,
              r.first_occurrence_at,
              r.last_occurrence_at,
            ],
          );
        }

        // Clone recurrence_exception
        const oldExceptions = await manager.query(
          `SELECT * FROM recurrence_exception WHERE event_id = $1`,
          [ev.id],
        );
        for (const exc of oldExceptions) {
          await manager.query(
            `
            INSERT INTO recurrence_exception (event_id, original_date, type, override_date, override_session_start_time, override_duration_minutes)
            VALUES ($1, $2, $3, $4, $5, $6)
            `,
            [
              newEventId,
              exc.original_date,
              exc.type,
              exc.override_date,
              exc.override_session_start_time,
              exc.override_duration_minutes,
            ],
          );
        }

        // Clone agenda_item
        const oldAgenda = await manager.query(
          `SELECT * FROM agenda_item WHERE event_id = $1 ORDER BY sort_order ASC`,
          [ev.id],
        );
        for (const ag of oldAgenda) {
          await manager.query(
            `
            INSERT INTO agenda_item (event_id, sort_order, start_time, end_time, activity)
            VALUES ($1, $2, $3, $4, $5)
            `,
            [newEventId, ag.sort_order, ag.start_time, ag.end_time, ag.activity],
          );
        }

        // Clone vendors with ID map
        const oldVendors = await manager.query(
          `SELECT * FROM vendor WHERE event_id = $1 ORDER BY sort_order ASC`,
          [ev.id],
        );
        const vendorIdMap = new Map<string, string>();
        for (const ven of oldVendors) {
          const insVen = await manager.query(
            `
            INSERT INTO vendor (event_id, name, phone, email, address, sort_order)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id
            `,
            [newEventId, ven.name, ven.phone, ven.email, ven.address, ven.sort_order],
          );
          vendorIdMap.set(ven.id, insVen[0].id);
        }

        // Clone contributors
        const oldContribs = await manager.query(
          `SELECT * FROM contributor_assignment WHERE event_id = $1`,
          [ev.id],
        );
        for (const c of oldContribs) {
          await manager.query(
            `
            INSERT INTO contributor_assignment (event_id, user_id, role, responsibility)
            VALUES ($1, $2, $3, $4)
            `,
            [newEventId, c.user_id, c.role, c.responsibility],
          );
        }

        // Clone event_item with ID map
        const oldItems = await manager.query(
          `SELECT * FROM event_item WHERE event_id = $1 ORDER BY sort_order ASC`,
          [ev.id],
        );
        const itemIdMap = new Map<string, string>();
        for (const it of oldItems) {
          const mappedVendorId = it.vendor_id ? vendorIdMap.get(it.vendor_id) || null : null;
          const insIt = await manager.query(
            `
            INSERT INTO event_item (event_id, lineage_id, breakdown_id, vendor_id, title, description, depends_on_participant, quantity, unit_price, sort_order)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id
            `,
            [
              newEventId,
              it.lineage_id,
              it.breakdown_id,
              mappedVendorId,
              it.title,
              it.description,
              it.depends_on_participant,
              it.quantity,
              it.unit_price,
              it.sort_order,
            ],
          );
          itemIdMap.set(it.id, insIt[0].id);
        }

        // Clone planned_occurrence_item with mapped item_id
        const oldPois = await manager.query(
          `SELECT * FROM planned_occurrence_item WHERE event_id = $1`,
          [ev.id],
        );
        for (const poi of oldPois) {
          const mappedItemId = itemIdMap.get(poi.event_item_id);
          if (mappedItemId) {
            await manager.query(
              `
              INSERT INTO planned_occurrence_item (event_id, event_item_id, original_date, is_included)
              VALUES ($1, $2, $3, $4)
              `,
              [newEventId, mappedItemId, poi.original_date, poi.is_included],
            );
          }
        }
      }

      // Clone annual_purchase_item
      const oldAnnual = await manager.query(
        `SELECT * FROM annual_purchase_item WHERE budget_plan_version_id = $1 ORDER BY sort_order ASC`,
        [sourceVersion.id],
      );
      for (const a of oldAnnual) {
        await manager.query(
          `
          INSERT INTO annual_purchase_item (budget_plan_version_id, lineage_id, name, description, quantity, unit_price, sort_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          `,
          [newVersion.id, a.lineage_id, a.name, a.description, a.quantity, a.unit_price, a.sort_order],
        );
      }

      return {
        id: newVersion.id,
        budgetPlanId: newVersion.budget_plan_id,
        versionNo: newVersion.version_no,
        status: newVersion.status,
        parentVersionId: newVersion.parent_version_id,
        submissionReason: newVersion.submission_reason,
        changeSummary: newVersion.change_summary,
        submittedBy: newVersion.submitted_by,
        submittedAt: newVersion.submitted_at,
        createdAt: newVersion.created_at,
        updatedAt: newVersion.updated_at,
      };
    });
  }

  // ─── 4. Delete Version Draft (Hủy bản sửa) ──────────────────────────────────
  async deleteVersionDraft(versionId: string, user: JwtPayload): Promise<void> {
    const { version } = await this.assertEditableDraft(versionId, user);

    // Initial draft generated by provisioning has parentVersionId == null
    if (!version.parentVersionId) {
      throw new ConflictException('The initial draft created by the system cannot be deleted');
    }

    await this.versionRepository.delete(versionId);
  }

  // ─── 5. Summary ────────────────────────────────────────────────────────────
  async getVersionSummary(versionId: string, user: JwtPayload): Promise<VersionSummaryResponseDto> {
    const version = await this.versionRepository.findOne({ where: { id: versionId } as any });
    if (!version) throw new NotFoundException('Version not found');

    const plan = await this.planRepository.findOne({
      where: { id: version.budgetPlanId } as any,
      relations: ['fiscalYear'],
    });
    if (!plan) throw new NotFoundException('Budget plan not found');

    const isCO = this.isClubOwner(user);
    const userClubId = await this.getUserClubId(user);
    if (isCO && plan.clubId !== userClubId) throw new NotFoundException('Version not found');
    if (!isCO && version.status === BudgetPlanVersionStatus.DRAFT) throw new NotFoundException('Version not found');

    // Calculate details
    const detail = await this.getVersionDetail(versionId, user);

    // Group items by breakdown
    const breakdownMap = new Map<string, { id: string; name: string; type: string; total: number }>();

    // Load breakdowns list
    const breakdowns = await this.dataSource.query(`SELECT id, name, type FROM item_breakdown`);
    for (const b of breakdowns) {
      breakdownMap.set(b.id, { id: b.id, name: b.name, type: b.type, total: 0 });
    }

    // Accumulate event items
    const eventItemsRows = await this.dataSource.query(
      `
      SELECT ei.breakdown_id, ei.event_id, ei.id as item_id, ei.quantity, ei.unit_price, ei.depends_on_participant,
             e.expected_participants
      FROM event_item ei
      JOIN event e ON e.id = ei.event_id
      WHERE e.budget_plan_version_id = $1
      `,
      [versionId],
    );

    for (const ei of eventItemsRows) {
      const bInfo = breakdownMap.get(ei.breakdown_id);
      if (bInfo) {
        // Find session count of that event
        const evDetail = detail.events.find((e) => e.id === ei.event_id);
        const sessionCount = evDetail ? evDetail.sessionCount : 1;
        const effectiveQty = ei.depends_on_participant ? ei.expected_participants : Number(ei.quantity);
        const cost = Math.round(effectiveQty * Number(ei.unit_price) * sessionCount);
        bInfo.total += cost;
      }
    }

    // Accumulate annual purchases into hardware/consumables/services or general
    let annualTotal = 0;
    for (const ap of detail.annualPurchases) {
      annualTotal += ap.totalAmount;
    }

    const grandTotal = detail.grandTotal;
    const breakdownSummary = Array.from(breakdownMap.values())
      .filter((b) => b.total > 0)
      .map((b) => ({
        breakdownId: b.id,
        name: b.name,
        type: b.type,
        totalAmount: b.total,
        percentOfTotal: grandTotal > 0 ? Number(((b.total / grandTotal) * 100).toFixed(1)) : 0,
      }));

    const targetPool = plan.fiscalYear?.targetBudgetPool || 0;
    const percentOfTargetPool = targetPool > 0 ? Number(((grandTotal / targetPool) * 100).toFixed(1)) : undefined;

    let eventsTotal = 0;
    for (const ev of detail.events) {
      eventsTotal += ev.totalAmount;
    }

    return {
      versionId: version.id,
      versionNo: version.versionNo,
      status: version.status,
      eventsTotal,
      annualPurchasesTotal: annualTotal,
      grandTotal,
      targetBudgetPool: targetPool,
      percentOfTargetPool,
      breakdownSummary,
    };
  }

  // ─── 6. Diff ───────────────────────────────────────────────────────────────
  async getVersionDiff(
    versionId: string,
    baseVersionIdParam: string | undefined,
    user: JwtPayload,
  ): Promise<VersionDiffResponseDto> {
    const curVersion = await this.versionRepository.findOne({ where: { id: versionId } as any });
    if (!curVersion) throw new NotFoundException('Current version not found');

    const baseVersionId = baseVersionIdParam || curVersion.parentVersionId;
    if (!baseVersionId) {
      throw new NotFoundException('Base version not found to compare');
    }

    const curDetail = await this.getVersionDetail(versionId, user);
    const baseDetail = await this.getVersionDetail(baseVersionId, user);

    // Map events by identityId
    const baseEventMap = new Map<string, any>();
    for (const ev of baseDetail.events) baseEventMap.set(ev.identityId, ev);

    const curEventMap = new Map<string, any>();
    for (const ev of curDetail.events) curEventMap.set(ev.identityId, ev);

    const eventsAdded: any[] = [];
    const eventsRemoved: any[] = [];
    const eventsChanged: any[] = [];

    for (const [idId, curEv] of curEventMap.entries()) {
      if (!baseEventMap.has(idId)) {
        eventsAdded.push(curEv);
      } else {
        const baseEv = baseEventMap.get(idId);
        const changes: Record<string, { old: any; new: any }> = {};
        if (baseEv.title !== curEv.title) changes.title = { old: baseEv.title, new: curEv.title };
        if (baseEv.expectedParticipants !== curEv.expectedParticipants)
          changes.expectedParticipants = { old: baseEv.expectedParticipants, new: curEv.expectedParticipants };
        if (baseEv.sessionCount !== curEv.sessionCount)
          changes.sessionCount = { old: baseEv.sessionCount, new: curEv.sessionCount };
        if (baseEv.totalAmount !== curEv.totalAmount)
          changes.totalAmount = { old: baseEv.totalAmount, new: curEv.totalAmount };

        if (Object.keys(changes).length > 0) {
          eventsChanged.push({
            identityId: idId,
            title: curEv.title,
            changes,
          });
        }
      }
    }

    for (const [idId, baseEv] of baseEventMap.entries()) {
      if (!curEventMap.has(idId)) {
        eventsRemoved.push(baseEv);
      }
    }

    // Map annual purchases by lineageId
    const baseAnnualMap = new Map<string, any>();
    for (const a of baseDetail.annualPurchases) baseAnnualMap.set(a.lineageId, a);

    const curAnnualMap = new Map<string, any>();
    for (const a of curDetail.annualPurchases) curAnnualMap.set(a.lineageId, a);

    const annualAdded: any[] = [];
    const annualRemoved: any[] = [];
    const annualChanged: any[] = [];

    for (const [linId, curA] of curAnnualMap.entries()) {
      if (!baseAnnualMap.has(linId)) {
        annualAdded.push(curA);
      } else {
        const baseA = baseAnnualMap.get(linId);
        const changes: Record<string, { old: any; new: any }> = {};
        if (baseA.name !== curA.name) changes.name = { old: baseA.name, new: curA.name };
        if (baseA.quantity !== curA.quantity) changes.quantity = { old: baseA.quantity, new: curA.quantity };
        if (baseA.unitPrice !== curA.unitPrice) changes.unitPrice = { old: baseA.unitPrice, new: curA.unitPrice };
        if (baseA.totalAmount !== curA.totalAmount) changes.totalAmount = { old: baseA.totalAmount, new: curA.totalAmount };

        if (Object.keys(changes).length > 0) {
          annualChanged.push({
            lineageId: linId,
            name: curA.name,
            changes,
          });
        }
      }
    }

    for (const [linId, baseA] of baseAnnualMap.entries()) {
      if (!curAnnualMap.has(linId)) {
        annualRemoved.push(baseA);
      }
    }

    return {
      currentVersionId: versionId,
      baseVersionId,
      events: {
        added: eventsAdded,
        removed: eventsRemoved,
        changed: eventsChanged,
      },
      annualPurchases: {
        added: annualAdded,
        removed: annualRemoved,
        changed: annualChanged,
      },
      totalDifference: curDetail.grandTotal - baseDetail.grandTotal,
    };
  }

  // ─── 7. Validation ─────────────────────────────────────────────────────────
  async validateVersion(versionId: string, user: JwtPayload): Promise<VersionValidationResponseDto> {
    const { version, plan } = await this.assertEditableDraft(versionId, user);
    const errors: string[] = [];

    // Load events
    const events = await this.dataSource.query(
      `
      SELECT e.*, rr.frequency, rr.interval, rr.by_weekday, rr.by_month_day,
             rr.active_from_month, rr.active_to_month, rr.series_start_date, rr.series_end_date,
             rr.session_start_time, rr.session_duration_minutes, rr.timezone
      FROM event e
      LEFT JOIN recurrence_rule rr ON rr.event_id = e.id
      WHERE e.budget_plan_version_id = $1
      `,
      [versionId],
    );

    const annualPurchases = await this.dataSource.query(
      `SELECT * FROM annual_purchase_item WHERE budget_plan_version_id = $1`,
      [versionId],
    );

    // Rule 1: At least 1 event or 1 annual purchase item
    if (events.length === 0 && annualPurchases.length === 0) {
      errors.push('Kế hoạch phải có ít nhất 1 sự kiện hoặc 1 mục mua sắm cả năm');
    }

    const fyStart = plan.fiscalYear?.startedDate ? new Date(plan.fiscalYear.startedDate) : null;
    const fyEnd = plan.fiscalYear?.endedDate ? new Date(plan.fiscalYear.endedDate) : null;

    for (const ev of events) {
      // Rule 5: Each event has at least 1 budget item
      const itemRows = await this.dataSource.query(
        `SELECT id FROM event_item WHERE event_id = $1`,
        [ev.id],
      );
      if (itemRows.length === 0) {
        errors.push(`Sự kiện "${ev.title}": chưa có mục ngân sách nào`);
      }

      // Rule 2 & 3: Recurrence rule exists, generates at least 1 session, sessions within fiscal year bounds
      if (!ev.series_start_date) {
        errors.push(`Sự kiện "${ev.title}": chưa thiết lập quy tắc lặp lại`);
      } else {
        const excRows = await this.dataSource.query(
          `SELECT * FROM recurrence_exception WHERE event_id = $1`,
          [ev.id],
        );

        const sessions = generateSessions(
          {
            frequency: ev.frequency,
            interval: ev.interval,
            byWeekday: ev.by_weekday,
            byMonthDay: ev.by_month_day,
            activeFromMonth: ev.active_from_month,
            activeToMonth: ev.active_to_month,
            seriesStartDate: ev.series_start_date,
            seriesEndDate: ev.series_end_date,
            sessionStartTime: ev.session_start_time,
            sessionDurationMinutes: ev.session_duration_minutes,
            timezone: ev.timezone,
          },
          excRows.map((x: any) => ({
            originalDate: x.original_date,
            type: x.type,
            overrideDate: x.override_date,
            overrideSessionStartTime: x.override_session_start_time,
            overrideDurationMinutes: x.override_duration_minutes,
          })),
        );

        if (sessions.length === 0) {
          errors.push(`Sự kiện "${ev.title}": quy tắc lặp không sinh ra buổi nào (hoặc đã bị bỏ qua hết)`);
        }

        // Sessions within fiscal year date range
        for (const s of sessions) {
          if (fyStart && s.startAt < fyStart) {
            errors.push(`Sự kiện "${ev.title}": buổi ngày ${s.originalDate} bắt đầu trước năm tài chính`);
          }
          if (fyEnd && s.endAt > fyEnd) {
            errors.push(`Sự kiện "${ev.title}": buổi ngày ${s.originalDate} kết thúc sau năm tài chính`);
          }
        }

        // Rule 4: Orphan recurrence_exception or planned_occurrence_item
        // Raw rule dates without SKIP
        const rawSessions = generateSessions({
          frequency: ev.frequency,
          interval: ev.interval,
          byWeekday: ev.by_weekday,
          byMonthDay: ev.by_month_day,
          activeFromMonth: ev.active_from_month,
          activeToMonth: ev.active_to_month,
          seriesStartDate: ev.series_start_date,
          seriesEndDate: ev.series_end_date,
          sessionStartTime: ev.session_start_time,
          sessionDurationMinutes: ev.session_duration_minutes,
          timezone: ev.timezone,
        });
        const validDatesSet = new Set(rawSessions.map((rs) => rs.originalDate));

        for (const x of excRows) {
          const dateStr = x.original_date instanceof Date ? x.original_date.toISOString().slice(0, 10) : String(x.original_date);
          if (!validDatesSet.has(dateStr)) {
            errors.push(`Sự kiện "${ev.title}": ngoại lệ ngày ${dateStr} không khớp buổi nào của lịch hiện tại`);
          }
        }

        const poiRows = await this.dataSource.query(
          `SELECT original_date FROM planned_occurrence_item WHERE event_id = $1`,
          [ev.id],
        );
        for (const p of poiRows) {
          const dateStr = p.original_date instanceof Date ? p.original_date.toISOString().slice(0, 10) : String(p.original_date);
          if (!validDatesSet.has(dateStr)) {
            errors.push(`Sự kiện "${ev.title}": lựa chọn item ngày ${dateStr} không khớp buổi nào của lịch hiện tại`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ─── 8. Submit Version ─────────────────────────────────────────────────────
  async submitVersion(
    versionId: string,
    dto: SubmitVersionDto,
    user: JwtPayload,
  ): Promise<VersionItemResponseDto> {
    return this.dataSource.transaction(async (manager: EntityManager) => {
      // 1. Lock budget_plan row to prevent concurrent submit
      const version = await manager
        .createQueryBuilder(BudgetPlanVersion, 'v')
        .where('v.id = :id', { id: versionId })
        .getOne();


      if (!version) throw new NotFoundException('Version not found');

      const planRows = await manager.query(
        `
        SELECT bp.*, fy.submission_open_date, fy.submission_deadline_date, fy.status as fy_status
        FROM budget_plan bp
        JOIN fiscal_year fy ON fy.id = bp.fiscal_year_id
        WHERE bp.id = $1
        FOR UPDATE OF bp
        `,
        [version.budgetPlanId],
      );
      if (planRows.length === 0) throw new NotFoundException('Budget plan not found');
      const plan = planRows[0];

      // Authorization
      const userClubId = await this.getUserClubId(user);
      if (!this.isClubOwner(user) || plan.club_id !== userClubId) {
        throw new ForbiddenException('Only the Club Owner of this club can submit the budget plan');
      }

      if (version.status !== BudgetPlanVersionStatus.DRAFT) {
        throw new ConflictException('This version is already submitted or closed');
      }

      // Check submission window
      const now = new Date();
      if (!plan.submission_open_date || !plan.submission_deadline_date) {
        throw new ConflictException('Fiscal year submission dates are not configured');
      }
      const openDate = new Date(plan.submission_open_date);
      const deadlineDate = new Date(plan.submission_deadline_date);

      if (now < openDate || now > deadlineDate) {
        throw new ConflictException(
          `Không thể nộp kế hoạch: Thời gian nộp là từ ${openDate.toLocaleDateString()} đến ${deadlineDate.toLocaleDateString()}`,
        );
      }

      // 2. Validate business rules
      const val = await this.validateVersion(versionId, user);
      if (!val.valid) {
        throw new UnprocessableEntityException(val.errors);
      }

      // 3. Compute version_no
      const maxRow = await manager.query(
        `SELECT COALESCE(MAX(version_no), 0) as max_v FROM budget_plan_version WHERE budget_plan_id = $1`,
        [plan.id],
      );
      const nextVersionNo = Number(maxRow[0]?.max_v || 0) + 1;

      const reason =
        dto.submissionReason || (version.parentVersionId ? SubmissionReason.SELF_INITIATED : SubmissionReason.INITIAL);

      // 4. Supersede old versions
      await manager.query(
        `
        UPDATE budget_plan_version
        SET status = 'SUPERSEDED', updated_at = now()
        WHERE budget_plan_id = $1 AND status IN ('SUBMITTED', 'CHANGES_REQUESTED')
        `,
        [plan.id],
      );

      // 5. Update this version to SUBMITTED
      const updatedV = await manager.query(
        `
        UPDATE budget_plan_version
        SET version_no = $1, status = 'SUBMITTED', submitted_by = $2, submitted_at = now(),
            submission_reason = $3, change_summary = $4, updated_at = now()
        WHERE id = $5
        RETURNING *
        `,
        [nextVersionNo, user.sub, reason, dto.changeSummary || null, version.id],
      );

      // 6. Update plan
      await manager.query(
        `
        UPDATE budget_plan
        SET latest_submitted_version_id = $1, status = 'SUBMITTED', updated_at = now()
        WHERE id = $2
        `,
        [version.id, plan.id],
      );

      const v = updatedV[0];
      return {
        id: v.id,
        budgetPlanId: v.budget_plan_id,
        versionNo: v.version_no,
        status: v.status,
        parentVersionId: v.parent_version_id,
        submissionReason: v.submission_reason,
        changeSummary: v.change_summary,
        submittedBy: v.submitted_by,
        submittedAt: v.submitted_at,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      };
    });
  }
}
