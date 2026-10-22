import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { EventRepository } from '../repositories/event.repository';
import { RecurrenceRuleService } from '../../recurrence-rule/services/recurrence-rule.service';
import { CreateEventDto } from '../dtos/requests/create-event.dto';
import { PatchEventDto } from '../dtos/requests/patch-event.dto';
import { PreviewRecurrenceDto } from '../dtos/requests/preview-recurrence.dto';
import { generateSessions } from 'src/common/utils/session-generator';
import { BudgetCalculator, EventData } from 'src/common/utils/budget-calculator';
import { RoleName } from 'src/common/enums/role-name.enum';
import { UserPayload } from 'src/common/types/user-payload';

@Injectable()
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly recurrenceRuleService: RecurrenceRuleService,
    private readonly dataSource: DataSource,
  ) {}

  private isClubOwner(user: UserPayload): boolean {
    return user.roleName === RoleName.CLUB_OWNER;
  }

  private async getUserClubId(userId: string): Promise<string | null> {
    const rows = await this.dataSource.query(`SELECT club_id FROM "user" WHERE id = $1`, [userId]);
    return rows[0]?.club_id || null;
  }

  private validateAgendaDuration(
    sessionStartTime: string,
    durationMinutes: number,
    agendaItems: Array<{ startTime: string; endTime: string; activity: string }>,
  ) {
    if (!agendaItems || agendaItems.length === 0) return;

    const [startH, startM] = sessionStartTime.split(':').map(Number);
    const sessionStartTotal = startH * 60 + startM;
    const sessionEndTotal = sessionStartTotal + durationMinutes;

    for (const ag of agendaItems) {
      const [agStartH, agStartM] = ag.startTime.split(':').map(Number);
      let agStartTotal = agStartH * 60 + agStartM;
      if (agStartTotal < sessionStartTotal && sessionEndTotal > 1440) {
        agStartTotal += 1440;
      }

      const [agEndH, agEndM] = ag.endTime.split(':').map(Number);
      let agEndTotal = agEndH * 60 + agEndM;
      if (agEndTotal < agStartTotal) {
        agEndTotal += 1440;
      }

      if (agStartTotal < sessionStartTotal || agEndTotal > sessionEndTotal) {
        throw new BadRequestException(
          `Agenda item "${ag.activity}" (${ag.startTime} - ${ag.endTime}) falls outside session window (${sessionStartTime}, duration ${durationMinutes}m)`,
        );
      }
    }
  }

  private async assertDraftVersion(versionId: string, user: UserPayload): Promise<any> {
    const rows = await this.dataSource.query(
      `
      SELECT v.*, bp.club_id, fy.started_date, fy.ended_date, fy.submission_deadline_date
      FROM budget_plan_version v
      JOIN budget_plan bp ON bp.id = v.budget_plan_id
      JOIN fiscal_year fy ON fy.id = bp.fiscal_year_id
      WHERE v.id = $1
      `,
      [versionId],
    );
    if (rows.length === 0) throw new NotFoundException('Version not found');
    const version = rows[0];

    const userClubId = await this.getUserClubId(user.userId);
    if (!this.isClubOwner(user) || version.club_id !== userClubId) {
      throw new ForbiddenException('Only the Club Owner of this club can modify events');
    }
    if (version.status !== 'DRAFT') {
      throw new ConflictException('Version is immutable because it is not in DRAFT status');
    }
    if (version.submission_deadline_date && new Date() > new Date(version.submission_deadline_date)) {
      throw new ConflictException('The submission deadline for this fiscal year has passed');
    }
    return version;
  }

  // ─── 1. Get Events of Version ──────────────────────────────────────────────
  async getEventsByVersion(versionId: string, user: UserPayload): Promise<any[]> {
    const versionRows = await this.dataSource.query(
      `
      SELECT v.*, bp.club_id
      FROM budget_plan_version v
      JOIN budget_plan bp ON bp.id = v.budget_plan_id
      WHERE v.id = $1
      `,
      [versionId],
    );
    if (versionRows.length === 0) throw new NotFoundException('Version not found');
    const version = versionRows[0];

    const userClubId = await this.getUserClubId(user.userId);
    const isCO = this.isClubOwner(user);

    if (isCO && version.club_id !== userClubId) {
      throw new NotFoundException('Version not found');
    }
    if (!isCO && version.status === 'DRAFT') {
      throw new NotFoundException('Version not found');
    }

    const events = await this.dataSource.query(
      `
      SELECT e.*, rr.frequency, rr.interval, rr.by_weekday, rr.by_month_day,
             rr.active_from_month, rr.active_to_month, rr.series_start_date, rr.series_end_date,
             rr.session_start_time, rr.session_duration_minutes, rr.timezone,
             rr.occurrence_count, rr.first_occurrence_at, rr.last_occurrence_at
      FROM event e
      LEFT JOIN recurrence_rule rr ON rr.event_id = e.id
      WHERE e.budget_plan_version_id = $1
      ORDER BY e.sort_order ASC, e.created_at ASC
      `,
      [versionId],
    );

    const result: any[] = [];
    for (const ev of events) {
      const excRows = await this.dataSource.query(
        `SELECT * FROM recurrence_exception WHERE event_id = $1`,
        [ev.id],
      );
      const itemsRows = await this.dataSource.query(
        `SELECT * FROM event_item WHERE event_id = $1`,
        [ev.id],
      );
      const poiRows = await this.dataSource.query(
        `SELECT * FROM planned_occurrence_item WHERE event_id = $1`,
        [ev.id],
      );

      const sessions = ev.series_start_date
        ? generateSessions(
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
          )
        : [];

      const calcEvent: EventData = {
        id: ev.id,
        expectedParticipants: ev.expected_participants,
        sessions,
        items: itemsRows.map((i: any) => ({
          id: i.id,
          breakdownId: i.breakdown_id,
          dependsOnParticipant: i.depends_on_participant,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unit_price),
        })),
        plannedOccurrenceItems: poiRows.map((p: any) => ({
          eventItemId: p.event_item_id,
          originalDate: p.original_date instanceof Date ? p.original_date.toISOString().slice(0, 10) : String(p.original_date),
          isIncluded: p.is_included,
        })),
      };


      const eventSummary = BudgetCalculator.calculateEventBudget(calcEvent);

      result.push({
        id: ev.id,
        eventIdentityId: ev.event_identity_id,
        title: ev.title,
        description: ev.description,
        avatarUrl: ev.avatar_url,
        location: ev.location,
        expectedParticipants: ev.expected_participants,
        sortOrder: ev.sort_order,
        recurrenceSummary: ev.frequency
          ? `${ev.frequency} (${ev.series_start_date} to ${ev.series_end_date})`
          : null,
        sessionCount: sessions.length,
        totalAmount: eventSummary.eventTotal,
        firstOccurrenceAt: ev.first_occurrence_at,
        lastOccurrenceAt: ev.last_occurrence_at,
        createdAt: ev.created_at,
        updatedAt: ev.updated_at,
      });
    }

    return result;
  }

  // ─── 2. Get Event Detail ───────────────────────────────────────────────────
  async getEventDetail(eventId: string, user: UserPayload): Promise<any> {
    const eventRows = await this.dataSource.query(
      `
      SELECT e.*, bpv.status as version_status, bp.club_id
      FROM event e
      JOIN budget_plan_version bpv ON bpv.id = e.budget_plan_version_id
      JOIN budget_plan bp ON bp.id = bpv.budget_plan_id
      WHERE e.id = $1
      `,
      [eventId],
    );
    if (eventRows.length === 0) throw new NotFoundException('Event not found');
    const ev = eventRows[0];

    const userClubId = await this.getUserClubId(user.userId);
    const isCO = this.isClubOwner(user);

    if (isCO && ev.club_id !== userClubId) {
      throw new NotFoundException('Event not found');
    }
    if (!isCO && ev.version_status === 'DRAFT') {
      throw new NotFoundException('Event not found');
    }

    const ruleRows = await this.dataSource.query(
      `SELECT * FROM recurrence_rule WHERE event_id = $1`,
      [eventId],
    );
    const agendaRows = await this.dataSource.query(
      `SELECT * FROM agenda_item WHERE event_id = $1 ORDER BY sort_order ASC`,
      [eventId],
    );
    const vendorRows = await this.dataSource.query(
      `SELECT * FROM vendor WHERE event_id = $1 ORDER BY sort_order ASC`,
      [eventId],
    );
    const contribRows = await this.dataSource.query(
      `
      SELECT ca.*, u.name as user_name, u.email as user_email
      FROM contributor_assignment ca
      JOIN "user" u ON u.id = ca.user_id
      WHERE ca.event_id = $1
      `,
      [eventId],
    );

    return {
      id: ev.id,
      budgetPlanVersionId: ev.budget_plan_version_id,
      eventIdentityId: ev.event_identity_id,
      title: ev.title,
      description: ev.description,
      avatarUrl: ev.avatar_url,
      location: ev.location,
      expectedParticipants: ev.expected_participants,
      sortOrder: ev.sort_order,
      recurrenceRule: ruleRows[0]
        ? {
            id: ruleRows[0].id,
            frequency: ruleRows[0].frequency,
            interval: ruleRows[0].interval,
            byWeekday: ruleRows[0].by_weekday,
            byMonthDay: ruleRows[0].by_month_day,
            activeFromMonth: ruleRows[0].active_from_month,
            activeToMonth: ruleRows[0].active_to_month,
            seriesStartDate: ruleRows[0].series_start_date,
            seriesEndDate: ruleRows[0].series_end_date,
            sessionStartTime: ruleRows[0].session_start_time,
            sessionDurationMinutes: ruleRows[0].session_duration_minutes,
            timezone: ruleRows[0].timezone,
            occurrenceCount: ruleRows[0].occurrence_count,
            firstOccurrenceAt: ruleRows[0].first_occurrence_at,
            lastOccurrenceAt: ruleRows[0].last_occurrence_at,
          }
        : null,
      agendaItems: agendaRows.map((a: any) => ({
        id: a.id,
        startTime: a.start_time,
        endTime: a.end_time,
        activity: a.activity,
        sortOrder: a.sort_order,
      })),
      vendors: vendorRows.map((v: any) => ({
        id: v.id,
        name: v.name,
        phone: v.phone,
        email: v.email,
        address: v.address,
        sortOrder: v.sort_order,
      })),
      contributors: contribRows.map((c: any) => ({
        id: c.id,
        userId: c.user_id,
        userName: c.user_name,
        userEmail: c.user_email,
        role: c.role,
        responsibility: c.responsibility,
      })),
      createdAt: ev.created_at,
      updatedAt: ev.updated_at,
    };
  }

  // ─── 3. Create Event ───────────────────────────────────────────────────────
  async createEvent(versionId: string, dto: CreateEventDto, user: UserPayload): Promise<any> {
    const version = await this.assertDraftVersion(versionId, user);

    // Validate date bounds with fiscal year
    const seriesStart = new Date(dto.recurrenceRule.seriesStartDate);
    const seriesEnd = new Date(dto.recurrenceRule.seriesEndDate);
    const fyStart = new Date(version.started_date);
    const fyEnd = new Date(version.ended_date);

    if (seriesStart < fyStart || seriesEnd > fyEnd) {
      throw new BadRequestException(
        `Series dates (${dto.recurrenceRule.seriesStartDate} .. ${dto.recurrenceRule.seriesEndDate}) must be within fiscal year (${version.started_date} .. ${version.ended_date})`,
      );
    }

    // Validate agenda items duration
    this.validateAgendaDuration(
      dto.recurrenceRule.sessionStartTime,
      dto.recurrenceRule.sessionDurationMinutes,
      dto.agendaItems,
    );

    return this.dataSource.transaction(async (manager: EntityManager) => {
      // 1. Create event_identity
      const identRows = await manager.query(
        `INSERT INTO event_identity (budget_plan_id) VALUES ($1) RETURNING id`,
        [version.budget_plan_id],
      );
      const identityId = identRows[0].id;

      // 2. Create event
      const eventRows = await manager.query(
        `
        INSERT INTO event (budget_plan_version_id, event_identity_id, title, description, avatar_url, location, expected_participants, sort_order)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
        `,
        [
          versionId,
          identityId,
          dto.title,
          dto.description || null,
          dto.avatarUrl || null,
          dto.location,
          dto.expectedParticipants,
          dto.sortOrder ?? 0,
        ],
      );
      const eventId = eventRows[0].id;

      // 3. Create recurrence_rule
      const r = dto.recurrenceRule;
      await manager.query(
        `
        INSERT INTO recurrence_rule (event_id, frequency, "interval", by_weekday, by_month_day, active_from_month, active_to_month, series_start_date, series_end_date, session_start_time, session_duration_minutes, timezone)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        `,
        [
          eventId,
          r.frequency,
          r.interval ?? 1,
          r.byWeekday || null,
          r.byMonthDay || null,
          r.activeFromMonth || null,
          r.activeToMonth || null,
          r.seriesStartDate,
          r.seriesEndDate,
          r.sessionStartTime,
          r.sessionDurationMinutes,
          r.timezone || 'Asia/Ho_Chi_Minh',
        ],
      );

      // 4. Create agenda_items
      for (const ag of dto.agendaItems || []) {
        await manager.query(
          `
          INSERT INTO agenda_item (event_id, start_time, end_time, activity, sort_order)
          VALUES ($1, $2, $3, $4, $5)
          `,
          [eventId, ag.startTime, ag.endTime, ag.activity, ag.sortOrder ?? 0],
        );
      }

      // 5. Create vendors
      for (const ven of dto.vendors || []) {
        await manager.query(
          `
          INSERT INTO vendor (event_id, name, phone, email, address, sort_order)
          VALUES ($1, $2, $3, $4, $5, $6)
          `,
          [eventId, ven.name, ven.phone || null, ven.email || null, ven.address || null, ven.sortOrder ?? 0],
        );
      }

      // 6. Create contributors
      for (const c of dto.contributors || []) {
        await manager.query(
          `
          INSERT INTO contributor_assignment (event_id, user_id, role, responsibility)
          VALUES ($1, $2, $3, $4)
          `,
          [eventId, c.userId, c.role, c.responsibility || null],
        );
      }

      // 7. Recompute derived fields
      await this.recurrenceRuleService.recomputeDerivedFields(eventId, manager);

      return this.getEventDetail(eventId, user);
    });
  }

  // ─── 4. Update Event (PUT) ─────────────────────────────────────────────────
  async updateEvent(eventId: string, dto: CreateEventDto, user: UserPayload): Promise<any> {
    const existing = await this.dataSource.query(
      `SELECT budget_plan_version_id FROM event WHERE id = $1`,
      [eventId],
    );
    if (existing.length === 0) throw new NotFoundException('Event not found');
    const versionId = existing[0].budget_plan_version_id;

    const version = await this.assertDraftVersion(versionId, user);

    // Validate bounds
    const seriesStart = new Date(dto.recurrenceRule.seriesStartDate);
    const seriesEnd = new Date(dto.recurrenceRule.seriesEndDate);
    const fyStart = new Date(version.started_date);
    const fyEnd = new Date(version.ended_date);

    if (seriesStart < fyStart || seriesEnd > fyEnd) {
      throw new BadRequestException(
        `Series dates must be within fiscal year (${version.started_date} .. ${version.ended_date})`,
      );
    }

    this.validateAgendaDuration(
      dto.recurrenceRule.sessionStartTime,
      dto.recurrenceRule.sessionDurationMinutes,
      dto.agendaItems,
    );

    return this.dataSource.transaction(async (manager: EntityManager) => {
      // 1. Update basic info
      await manager.query(
        `
        UPDATE event
        SET title = $1, description = $2, avatar_url = $3, location = $4, expected_participants = $5, sort_order = $6, updated_at = now()
        WHERE id = $7
        `,
        [
          dto.title,
          dto.description || null,
          dto.avatarUrl || null,
          dto.location,
          dto.expectedParticipants,
          dto.sortOrder ?? 0,
          eventId,
        ],
      );

      // Sync items quantity if expectedParticipants changed
      await manager.query(
        `
        UPDATE event_item
        SET quantity = $1, updated_at = now()
        WHERE event_id = $2 AND depends_on_participant = true
        `,
        [dto.expectedParticipants, eventId],
      );

      // 2. Upsert recurrence_rule
      const r = dto.recurrenceRule;
      await manager.query(
        `
        INSERT INTO recurrence_rule (event_id, frequency, "interval", by_weekday, by_month_day, active_from_month, active_to_month, series_start_date, series_end_date, session_start_time, session_duration_minutes, timezone, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
        ON CONFLICT (event_id) DO UPDATE
        SET frequency = EXCLUDED.frequency,
            "interval" = EXCLUDED."interval",
            by_weekday = EXCLUDED.by_weekday,
            by_month_day = EXCLUDED.by_month_day,
            active_from_month = EXCLUDED.active_from_month,
            active_to_month = EXCLUDED.active_to_month,
            series_start_date = EXCLUDED.series_start_date,
            series_end_date = EXCLUDED.series_end_date,
            session_start_time = EXCLUDED.session_start_time,
            session_duration_minutes = EXCLUDED.session_duration_minutes,
            timezone = EXCLUDED.timezone,
            updated_at = now()
        `,
        [
          eventId,
          r.frequency,
          r.interval ?? 1,
          r.byWeekday || null,
          r.byMonthDay || null,
          r.activeFromMonth || null,
          r.activeToMonth || null,
          r.seriesStartDate,
          r.seriesEndDate,
          r.sessionStartTime,
          r.sessionDurationMinutes,
          r.timezone || 'Asia/Ho_Chi_Minh',
        ],
      );

      // 3. Sync agenda items
      await manager.query(`DELETE FROM agenda_item WHERE event_id = $1`, [eventId]);
      for (const ag of dto.agendaItems || []) {
        await manager.query(
          `
          INSERT INTO agenda_item (event_id, start_time, end_time, activity, sort_order)
          VALUES ($1, $2, $3, $4, $5)
          `,
          [eventId, ag.startTime, ag.endTime, ag.activity, ag.sortOrder ?? 0],
        );
      }

      // 4. Sync vendors with in-use check
      const currentVendors = await manager.query(`SELECT id FROM vendor WHERE event_id = $1`, [eventId]);
      const newVendorIds = new Set((dto.vendors || []).map((v) => v.id).filter(Boolean));

      for (const cv of currentVendors) {
        if (!newVendorIds.has(cv.id)) {
          // Check if used by event_item
          const usedRows = await manager.query(
            `SELECT id, title FROM event_item WHERE vendor_id = $1`,
            [cv.id],
          );
          if (usedRows.length > 0) {
            throw new ConflictException(
              `Cannot delete vendor because it is assigned to budget item "${usedRows[0].title}"`,
            );
          }
          await manager.query(`DELETE FROM vendor WHERE id = $1`, [cv.id]);
        }
      }

      for (const ven of dto.vendors || []) {
        if (ven.id) {
          await manager.query(
            `
            UPDATE vendor
            SET name = $1, phone = $2, email = $3, address = $4, sort_order = $5, updated_at = now()
            WHERE id = $6 AND event_id = $7
            `,
            [ven.name, ven.phone || null, ven.email || null, ven.address || null, ven.sortOrder ?? 0, ven.id, eventId],
          );
        } else {
          await manager.query(
            `
            INSERT INTO vendor (event_id, name, phone, email, address, sort_order)
            VALUES ($1, $2, $3, $4, $5, $6)
            `,
            [eventId, ven.name, ven.phone || null, ven.email || null, ven.address || null, ven.sortOrder ?? 0],
          );
        }
      }

      // 5. Sync contributors
      await manager.query(`DELETE FROM contributor_assignment WHERE event_id = $1`, [eventId]);
      for (const c of dto.contributors || []) {
        await manager.query(
          `
          INSERT INTO contributor_assignment (event_id, user_id, role, responsibility)
          VALUES ($1, $2, $3, $4)
          `,
          [eventId, c.userId, c.role, c.responsibility || null],
        );
      }

      // 6. Recompute derived fields
      await this.recurrenceRuleService.recomputeDerivedFields(eventId, manager);

      return this.getEventDetail(eventId, user);
    });
  }

  // ─── 5. Patch Event ────────────────────────────────────────────────────────
  async patchEvent(eventId: string, dto: PatchEventDto, user: UserPayload): Promise<any> {
    const existing = await this.dataSource.query(
      `SELECT budget_plan_version_id FROM event WHERE id = $1`,
      [eventId],
    );
    if (existing.length === 0) throw new NotFoundException('Event not found');
    await this.assertDraftVersion(existing[0].budget_plan_version_id, user);

    const updateFields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (dto.title !== undefined) {
      updateFields.push(`title = $${idx++}`);
      values.push(dto.title);
    }
    if (dto.description !== undefined) {
      updateFields.push(`description = $${idx++}`);
      values.push(dto.description);
    }
    if (dto.avatarUrl !== undefined) {
      updateFields.push(`avatar_url = $${idx++}`);
      values.push(dto.avatarUrl);
    }
    if (dto.location !== undefined) {
      updateFields.push(`location = $${idx++}`);
      values.push(dto.location);
    }
    if (dto.expectedParticipants !== undefined) {
      updateFields.push(`expected_participants = $${idx++}`);
      values.push(dto.expectedParticipants);
    }
    if (dto.sortOrder !== undefined) {
      updateFields.push(`sort_order = $${idx++}`);
      values.push(dto.sortOrder);
    }

    if (updateFields.length > 0) {
      updateFields.push(`updated_at = now()`);
      values.push(eventId);
      await this.dataSource.query(
        `UPDATE event SET ${updateFields.join(', ')} WHERE id = $${idx}`,
        values,
      );

      if (dto.expectedParticipants !== undefined) {
        await this.dataSource.query(
          `
          UPDATE event_item
          SET quantity = $1, updated_at = now()
          WHERE event_id = $2 AND depends_on_participant = true
          `,
          [dto.expectedParticipants, eventId],
        );
      }
    }

    return this.getEventDetail(eventId, user);
  }

  // ─── 6. Delete Event ───────────────────────────────────────────────────────
  async deleteEvent(eventId: string, user: UserPayload): Promise<void> {
    const existing = await this.dataSource.query(
      `SELECT budget_plan_version_id, event_identity_id FROM event WHERE id = $1`,
      [eventId],
    );
    if (existing.length === 0) throw new NotFoundException('Event not found');
    const { budget_plan_version_id: versionId, event_identity_id: identityId } = existing[0];
    await this.assertDraftVersion(versionId, user);

    await this.dataSource.transaction(async (manager: EntityManager) => {
      // Delete event (cascades)
      await manager.query(`DELETE FROM event WHERE id = $1`, [eventId]);

      // Check if event_identity is used in any other versions
      const otherEvents = await manager.query(
        `SELECT id FROM event WHERE event_identity_id = $1`,
        [identityId],
      );
      if (otherEvents.length === 0) {
        await manager.query(`DELETE FROM event_identity WHERE id = $1`, [identityId]);
      }
    });
  }

  // ─── 7. Recurrence Preview ─────────────────────────────────────────────────
  async previewRecurrence(dto: PreviewRecurrenceDto): Promise<any> {
    const fyRows = await this.dataSource.query(
      `SELECT started_date, ended_date FROM fiscal_year WHERE id = $1`,
      [dto.fiscalYearId],
    );
    if (fyRows.length === 0) throw new NotFoundException('Fiscal year not found');
    const fy = fyRows[0];

    const seriesStart = new Date(dto.recurrenceRule.seriesStartDate);
    const seriesEnd = new Date(dto.recurrenceRule.seriesEndDate);
    const fyStart = new Date(fy.started_date);
    const fyEnd = new Date(fy.ended_date);

    if (seriesStart < fyStart || seriesEnd > fyEnd) {
      throw new BadRequestException(
        `Series dates must be within fiscal year (${fy.started_date} .. ${fy.ended_date})`,
      );
    }

    const sessions = generateSessions({
      frequency: dto.recurrenceRule.frequency,
      interval: dto.recurrenceRule.interval ?? 1,
      byWeekday: dto.recurrenceRule.byWeekday || null,
      byMonthDay: dto.recurrenceRule.byMonthDay || null,
      activeFromMonth: dto.recurrenceRule.activeFromMonth || null,
      activeToMonth: dto.recurrenceRule.activeToMonth || null,
      seriesStartDate: dto.recurrenceRule.seriesStartDate,
      seriesEndDate: dto.recurrenceRule.seriesEndDate,
      sessionStartTime: dto.recurrenceRule.sessionStartTime,
      sessionDurationMinutes: dto.recurrenceRule.sessionDurationMinutes,
      timezone: dto.recurrenceRule.timezone || 'Asia/Ho_Chi_Minh',
    });

    const sessionCount = sessions.length;
    const totalHours = (sessionCount * dto.recurrenceRule.sessionDurationMinutes) / 60;
    const firstStartAt = sessionCount > 0 ? sessions[0].startAt : null;
    const lastStartAt = sessionCount > 0 ? sessions[sessionCount - 1].startAt : null;

    return {
      sessionCount,
      totalHours: Math.round(totalHours * 10) / 10,
      firstStartAt,
      lastStartAt,
      sessions,
    };
  }

  // ─── 8. Get Event Sessions ─────────────────────────────────────────────────
  async getEventSessions(
    eventId: string,
    fromDate: string | undefined,
    toDate: string | undefined,
    user: UserPayload,
  ): Promise<any[]> {
    const eventRows = await this.dataSource.query(
      `
      SELECT e.*, bpv.status as version_status, bp.club_id,
             rr.frequency, rr.interval, rr.by_weekday, rr.by_month_day,
             rr.active_from_month, rr.active_to_month, rr.series_start_date, rr.series_end_date,
             rr.session_start_time, rr.session_duration_minutes, rr.timezone
      FROM event e
      JOIN budget_plan_version bpv ON bpv.id = e.budget_plan_version_id
      JOIN budget_plan bp ON bp.id = bpv.budget_plan_id
      LEFT JOIN recurrence_rule rr ON rr.event_id = e.id
      WHERE e.id = $1
      `,
      [eventId],
    );
    if (eventRows.length === 0) throw new NotFoundException('Event not found');
    const ev = eventRows[0];

    const userClubId = await this.getUserClubId(user.userId);
    const isCO = this.isClubOwner(user);

    if (isCO && ev.club_id !== userClubId) throw new NotFoundException('Event not found');
    if (!isCO && ev.version_status === 'DRAFT') throw new NotFoundException('Event not found');

    if (!ev.series_start_date) return [];

    const excRows = await this.dataSource.query(
      `SELECT * FROM recurrence_exception WHERE event_id = $1`,
      [eventId],
    );
    const itemsRows = await this.dataSource.query(
      `SELECT * FROM event_item WHERE event_id = $1`,
      [eventId],
    );
    const poiRows = await this.dataSource.query(
      `SELECT * FROM planned_occurrence_item WHERE event_id = $1`,
      [eventId],
    );

    const exceptions = excRows.map((x: any) => ({
      originalDate: x.original_date,
      type: x.type,
      overrideDate: x.override_date,
      overrideSessionStartTime: x.override_session_start_time,
      overrideDurationMinutes: x.override_duration_minutes,
    }));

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
      exceptions,
    );

    // Calculate items total per session
    const calcEvent: EventData = {
      id: ev.id,
      expectedParticipants: ev.expected_participants,
      sessions,
      items: itemsRows.map((i: any) => ({
        id: i.id,
        breakdownId: i.breakdown_id,
        dependsOnParticipant: i.depends_on_participant,
        quantity: Number(i.quantity),
        unitPrice: Number(i.unit_price),
      })),
      plannedOccurrenceItems: poiRows.map((p: any) => ({
        eventItemId: p.event_item_id,
        originalDate: p.original_date instanceof Date ? p.original_date.toISOString().slice(0, 10) : String(p.original_date),
        isIncluded: p.is_included,
      })),
    };

    const budget = BudgetCalculator.calculateEventBudget(calcEvent);

    const result = sessions.map((s) => {
      const excludedCount = poiRows.filter(
        (p: any) =>
          (p.original_date instanceof Date ? p.original_date.toISOString().slice(0, 10) : String(p.original_date)) === s.originalDate &&
          !p.is_included,
      ).length;

      let status = 'SCHEDULED';
      if (s.isRescheduled) status = 'RESCHEDULED';

      return {
        originalDate: s.originalDate,
        startAt: s.startAt,
        endAt: s.endAt,
        status,
        itemCount: itemsRows.length - excludedCount,
        total: budget.sessionTotals[s.originalDate] ?? 0,
      };
    });


    if (fromDate || toDate) {
      return result.filter((r) => {
        if (fromDate && r.originalDate < fromDate) return false;
        if (toDate && r.originalDate > toDate) return false;
        return true;
      });
    }

    return result;
  }

  // ─── 9. Get Event Session Detail ───────────────────────────────────────────
  async getEventSessionDetail(eventId: string, originalDate: string, user: UserPayload): Promise<any> {
    const sessions = await this.getEventSessions(eventId, originalDate, originalDate, user);
    if (sessions.length === 0) {
      throw new NotFoundException(`Session for date ${originalDate} not found`);
    }
    const session = sessions[0];

    const ev = await this.getEventDetail(eventId, user);
    const itemsRows = await this.dataSource.query(
      `
      SELECT ei.*, ib.name as breakdown_name, v.name as vendor_name
      FROM event_item ei
      JOIN item_breakdown ib ON ib.id = ei.breakdown_id
      LEFT JOIN vendor v ON v.id = ei.vendor_id
      WHERE ei.event_id = $1
      ORDER BY ei.sort_order ASC
      `,
      [eventId],
    );

    const poiRows = await this.dataSource.query(
      `SELECT * FROM planned_occurrence_item WHERE event_id = $1 AND original_date = $2`,
      [eventId, originalDate],
    );
    const poiMap = new Map(poiRows.map((p: any) => [p.event_item_id, p.is_included]));

    const items = itemsRows.map((i: any) => {
      const isIncluded = poiMap.has(i.id) ? poiMap.get(i.id) : true;
      const isDefault = !poiMap.has(i.id);
      const qty = i.depends_on_participant ? ev.expectedParticipants : Number(i.quantity);
      const unitPrice = Number(i.unit_price);
      const totalAmount = isIncluded ? Math.round(qty * unitPrice) : 0;

      return {
        id: i.id,
        breakdownId: i.breakdown_id,
        breakdownName: i.breakdown_name,
        vendorId: i.vendor_id,
        vendorName: i.vendor_name,
        title: i.title,
        description: i.description,
        dependsOnParticipant: i.depends_on_participant,
        quantity: qty,
        unitPrice,
        totalAmount,
        isIncluded,
        isDefault,
      };
    });

    return {
      session,
      items,
    };
  }
}


