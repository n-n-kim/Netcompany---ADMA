import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { PreviewRecurrenceBody } from '../dtos/requests/preview-recurrence.dto';
import { generateSessions } from '../recurrence/generate-sessions';
import { findSessionsOutsideFiscalYear } from '../recurrence/recurrence-validation';

export type RecurrencePreview = {
  sessionCount: number;
  firstStartAt: Date | null;
  lastStartAt: Date | null;
  totalHours: number;
};

@Injectable()
export class RecurrencePreviewService {
  constructor(@InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>) {}

  async preview(body: PreviewRecurrenceBody): Promise<RecurrencePreview> {
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: body.fiscalYearId });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');

    const { sessions } = generateSessions(body);
    if (findSessionsOutsideFiscalYear(sessions, fiscalYear).length) {
      throw new BadRequestException('Some sessions fall outside the fiscal year');
    }

    const totalMinutes = sessions.reduce((sum, s) => sum + (s.endAt.getTime() - s.startAt.getTime()) / 60_000, 0);
    return {
      sessionCount: sessions.length,
      firstStartAt: sessions[0]?.startAt ?? null,
      lastStartAt: sessions[sessions.length - 1]?.startAt ?? null,
      totalHours: Math.round((totalMinutes / 60) * 100) / 100,
    };
  }
}
