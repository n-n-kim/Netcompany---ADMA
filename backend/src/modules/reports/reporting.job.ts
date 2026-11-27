import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportsService } from './reports.service';

@Injectable()
export class ReportingJobs {
  private readonly logger = new Logger(ReportingJobs.name);

  constructor(private readonly reportsService: ReportsService) {}

  /** 00:20 on the first day of every month: preserve the previous month's program and club reports. */
  @Cron('20 0 1 * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async generateMonthlyReports(): Promise<void> {
    const generated = await this.reportsService.generateScheduledMonthly();
    if (generated) this.logger.log(`Generated ${generated} monthly reporting snapshot(s)`);
  }
}
