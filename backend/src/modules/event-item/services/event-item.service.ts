import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { EventItemRepository } from '../repositories/event-item.repository';
import { PutEventItemsDto } from '../dtos/requests/put-event-items.dto';
import { generateSessions } from 'src/common/utils/session-generator';

import { BudgetCalculator, EventData } from 'src/common/utils/budget-calculator';
import { RoleName } from 'src/common/enums/role-name.enum';
import { UserPayload } from 'src/common/types/user-payload';

@Injectable()
export class EventItemService {
  constructor(
    private readonly eventItemRepository: EventItemRepository,
    private readonly dataSource: DataSource,
  ) {}

  private isClubOwner(user: UserPayload): boolean {
    return user.roleName === RoleName.CLUB_OWNER;
  }

  private async getUserClubId(userId: string): Promise<string | null> {
    const rows = await this.dataSource.query(`SELECT club_id FROM "user" WHERE id = $1`, [userId]);
    return rows[0]?.club_id || null;
  }

  private async assertDraftEvent(eventId: string, user: UserPayload): Promise<any> {
    const rows = await this.dataSource.query(
      `
      SELECT e.*, bp.club_id, bpv.status as version_status, fy.submission_deadline_date
      FROM event e
      JOIN budget_plan_version bpv ON bpv.id = e.budget_plan_version_id
      JOIN budget_plan bp ON bp.id = bpv.budget_plan_id
      JOIN fiscal_year fy ON fy.id = bp.fiscal_year_id
      WHERE e.id = $1
      `,
      [eventId],
    );
    if (rows.length === 0) throw new NotFoundException('Event not found');
    const ev = rows[0];

    const userClubId = await this.getUserClubId(user.userId);
    if (!this.isClubOwner(user) || ev.club_id !== userClubId) {
      throw new ForbiddenException('Only the Club Owner of this club can modify budget items');
    }
    if (ev.version_status !== 'DRAFT') {
      throw new ConflictException('Version is immutable because it is not in DRAFT status');
    }
    if (ev.submission_deadline_date && new Date() > new Date(ev.submission_deadline_date)) {
      throw new ConflictException('The submission deadline for this fiscal year has passed');
    }
    return ev;
  }

  // ─── 1. Get Event Items Grouped by Breakdown ───────────────────────────────
  async getEventItems(eventId: string, user: UserPayload): Promise<any> {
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

    const excRows = await this.dataSource.query(
      `SELECT * FROM recurrence_exception WHERE event_id = $1`,
      [eventId],
    );
    const itemsRows = await this.dataSource.query(
      `
      SELECT ei.*, ib.name as breakdown_name, ib.sort_order as breakdown_sort_order,
             v.name as vendor_name
      FROM event_item ei
      JOIN item_breakdown ib ON ib.id = ei.breakdown_id
      LEFT JOIN vendor v ON v.id = ei.vendor_id
      WHERE ei.event_id = $1
      ORDER BY ib.sort_order ASC, ei.sort_order ASC, ei.created_at ASC
      `,
      [eventId],
    );
    const poiRows = await this.dataSource.query(
      `SELECT * FROM planned_occurrence_item WHERE event_id = $1`,
      [eventId],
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


    const budget = BudgetCalculator.calculateEventBudget(calcEvent);

    // Group items by breakdown
    const breakdownMap = new Map<string, any>();
    for (const item of itemsRows) {
      const bId = item.breakdown_id;
      if (!breakdownMap.has(bId)) {
        breakdownMap.set(bId, {
          breakdownId: bId,
          breakdownName: item.breakdown_name,
          sortOrder: item.breakdown_sort_order,
          subtotalPerSession: 0,
          items: [],
        });
      }

      const bGroup = breakdownMap.get(bId);
      const qty = item.depends_on_participant ? ev.expected_participants : Number(item.quantity);
      const unitPrice = Number(item.unit_price);
      const lineTotal = Math.round(qty * unitPrice);

      bGroup.subtotalPerSession += lineTotal;
      bGroup.items.push({
        id: item.id,
        lineageId: item.lineage_id,
        breakdownId: item.breakdown_id,
        vendorId: item.vendor_id,
        vendorName: item.vendor_name,
        title: item.title,
        description: item.description,
        dependsOnParticipant: item.depends_on_participant,
        quantity: qty,
        unitPrice,
        lineTotalPerSession: lineTotal,
        sortOrder: item.sort_order,
      });
    }

    const breakdowns = Array.from(breakdownMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);

    return {
      eventId,
      sessionCount: sessions.length,
      eventTotal: budget.eventTotal,
      breakdowns,
    };
  }

  // ─── 2. Update Event Items (PUT) ───────────────────────────────────────────
  async updateEventItems(eventId: string, dto: PutEventItemsDto, user: UserPayload): Promise<any> {
    const ev = await this.assertDraftEvent(eventId, user);

    // 1. Validate breakdowns
    const breakdownIds = Array.from(new Set(dto.items.map((i: any) => i.breakdownId)));
    if (breakdownIds.length > 0) {
      const validBreakdowns = await this.dataSource.query(
        `SELECT id FROM item_breakdown WHERE id = ANY($1) AND type = 'EVENT' AND is_active = true`,
        [breakdownIds],
      );
      if (validBreakdowns.length !== breakdownIds.length) {
        throw new BadRequestException('One or more breakdown IDs are invalid, inactive, or not of type EVENT');
      }
    }

    // 2. Validate vendors
    const vendorIds = Array.from(new Set(dto.items.map((i: any) => i.vendorId).filter(Boolean)));
    if (vendorIds.length > 0) {
      const validVendors = await this.dataSource.query(
        `SELECT id FROM vendor WHERE id = ANY($1) AND event_id = $2`,
        [vendorIds, eventId],
      );
      if (validVendors.length !== vendorIds.length) {
        throw new BadRequestException('One or more vendors do not belong to this event');
      }
    }

    // 3. Upsert items in transaction
    await this.dataSource.transaction(async (manager: EntityManager) => {
      const existingItems = await manager.query(
        `SELECT id FROM event_item WHERE event_id = $1`,
        [eventId],
      );
      const incomingIds = new Set(dto.items.map((i: any) => i.id).filter(Boolean));


      // Delete items not in incoming list
      for (const ex of existingItems) {
        if (!incomingIds.has(ex.id)) {
          await manager.query(`DELETE FROM event_item WHERE id = $1`, [ex.id]);
        }
      }

      // Upsert
      for (const item of dto.items) {
        const qty = item.dependsOnParticipant ? ev.expected_participants : item.quantity;
        if (item.id) {
          await manager.query(
            `
            UPDATE event_item
            SET breakdown_id = $1, vendor_id = $2, title = $3, description = $4,
                depends_on_participant = $5, quantity = $6, unit_price = $7, sort_order = $8, updated_at = now()
            WHERE id = $9 AND event_id = $10
            `,
            [
              item.breakdownId,
              item.vendorId || null,
              item.title,
              item.description || null,
              item.dependsOnParticipant,
              qty,
              item.unitPrice,
              item.sortOrder ?? 0,
              item.id,
              eventId,
            ],
          );
        } else {
          await manager.query(
            `
            INSERT INTO event_item (event_id, lineage_id, breakdown_id, vendor_id, title, description, depends_on_participant, quantity, unit_price, sort_order)
            VALUES ($1, COALESCE($2, gen_random_uuid()), $3, $4, $5, $6, $7, $8, $9, $10)
            `,
            [
              eventId,
              item.lineageId || null,
              item.breakdownId,
              item.vendorId || null,
              item.title,
              item.description || null,
              item.dependsOnParticipant,
              qty,
              item.unitPrice,
              item.sortOrder ?? 0,
            ],
          );
        }
      }
    });

    return this.getEventItems(eventId, user);
  }

  // ─── 3. Get Budget Summary (SUMMARY mode) ──────────────────────────────────
  async getEventBudgetSummary(eventId: string, user: UserPayload): Promise<any> {
    const data = await this.getEventItems(eventId, user);
    let totalItems = 0;
    const breakdowns: any[] = [];

    for (const bg of data.breakdowns) {
      totalItems += bg.items.length;
      const amount = bg.subtotalPerSession * data.sessionCount; // default session estimate
      breakdowns.push({
        breakdownId: bg.breakdownId,
        name: bg.breakdownName,
        itemCount: bg.items.length,
        amount,
        percent: data.eventTotal > 0 ? Math.round((amount / data.eventTotal) * 1000) / 10 : 0,
      });
    }

    return {
      total: data.eventTotal,
      breakdownCount: data.breakdowns.length,
      itemCount: totalItems,
      breakdowns,
    };
  }
}


