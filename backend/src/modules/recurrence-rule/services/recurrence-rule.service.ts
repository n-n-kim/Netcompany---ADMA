import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { RecurrenceRuleRepository } from '../repositories/recurrence-rule.repository';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';
import { generateSessions } from 'src/common/utils/session-generator';

@Injectable()
export class RecurrenceRuleService {
  constructor(private readonly recurrenceRuleRepository: RecurrenceRuleRepository) {}

  async findByEventId(eventId: string): Promise<RecurrenceRule | null> {
    return this.recurrenceRuleRepository.findOne({ where: { eventId } as any });
  }

  async recomputeDerivedFields(eventId: string, manager?: EntityManager): Promise<void> {
    const repo = manager
      ? manager.getRepository(RecurrenceRule)
      : this.recurrenceRuleRepository;

    const rule = await repo.findOne({ where: { eventId } as any });
    if (!rule) return;

    const excRows = manager
      ? await manager.query(`SELECT * FROM recurrence_exception WHERE event_id = $1`, [eventId])
      : await this.recurrenceRuleRepository.query(`SELECT * FROM recurrence_exception WHERE event_id = $1`, [eventId]);

    const sessions = generateSessions(
      {
        frequency: rule.frequency,
        interval: rule.interval,
        byWeekday: rule.byWeekday,
        byMonthDay: rule.byMonthDay,
        activeFromMonth: rule.activeFromMonth,
        activeToMonth: rule.activeToMonth,
        seriesStartDate: rule.seriesStartDate,
        seriesEndDate: rule.seriesEndDate,
        sessionStartTime: rule.sessionStartTime,
        sessionDurationMinutes: rule.sessionDurationMinutes,
        timezone: rule.timezone,
      },
      excRows.map((x: any) => ({
        originalDate: x.original_date,
        type: x.type,
        overrideDate: x.override_date,
        overrideSessionStartTime: x.override_session_start_time,
        overrideDurationMinutes: x.override_duration_minutes,
      })),
    );

    const occurrenceCount = sessions.length;
    const firstOccurrenceAt = sessions.length > 0 ? sessions[0].startAt : null;
    const lastOccurrenceAt = sessions.length > 0 ? sessions[sessions.length - 1].startAt : null;

    await repo.update(rule.id, {
      occurrenceCount,
      firstOccurrenceAt,
      lastOccurrenceAt,
    });
  }
}

