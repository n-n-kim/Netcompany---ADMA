import { Injectable, Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { currentYear } from 'src/common/utils/fiscal-year';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from '../fiscal-year/enums/fiscal-year-status.enum';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../budget-plan/enums/budget-plan-status.enum';
import { BudgetPlanModule, BudgetPlanService } from '../budget-plan/budget-plan.module';
import { Event } from '../event/entities/event.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../occurrence/enums/occurrence.enum';
import { ReviewSubmission } from '../review/entities/review-submission.entity';
import { SubmissionStatus } from '../review/enums/review.enum';
import { ReportsModule } from '../reports/reports.module';
import { ReportingJobs } from '../reports/reporting.job';

const TZ = 'Asia/Ho_Chi_Minh';

/**
 * Background jobs (docs/api-plan.md §11). Idempotent: running one twice changes nothing.
 * FY<N> is the budget of year N: planned during N-1, operated during N.
 */
@Injectable()
export class PlanningJobs implements OnApplicationBootstrap {
  private readonly logger = new Logger(PlanningJobs.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly planService: BudgetPlanService,
  ) {}

  /** Catch up if the server was down at midnight on 1/1. */
  async onApplicationBootstrap(): Promise<void> {
    if (process.env.DISABLE_JOBS === 'true') return;
    await this.yearRollover().catch((error) => this.logger.error(`Year rollover failed: ${error}`));
  }

  /**
   * Job 1 – 00:00 on 1/1. Year Y starts:
   * - FY(Y+1) is created as DRAFT (the Chairman configures and publishes it) and every club gets a plan
   * - FY(Y) PLANNING -> OPERATING: approved plans -> OPERATING, planned dates -> SCHEDULED, open submissions -> WITHDRAWN
   * - FY(Y-1) OPERATING -> CLOSED with its plans
   */
  @Cron('0 0 1 1 *', { timeZone: TZ })
  async yearRollover(): Promise<void> {
    const year = currentYear();
    await this.dataSource.transaction(async (m) => {
      const fyRepo = m.getRepository(FiscalYear);

      let next = await fyRepo.findOneBy({ year: year + 1 });
      if (!next) {
        next = await fyRepo.save(
          fyRepo.create({
            year: year + 1,
            status: FiscalYearStatus.DRAFT,
            targetBudgetPool: 0,
            planningOpenDate: `${year}-01-01`,
            planningDeadlineDate: `${year}-12-15`,
          }),
        );
        this.logger.log(`Created FY${year + 1}`);
      }
      const created = await this.planService.ensurePlans(next, m);
      if (created) this.logger.log(`Created ${created} budget plan(s) for FY${year + 1}`);

      const current = await fyRepo.findOneBy({ year });
      if (current && [FiscalYearStatus.DRAFT, FiscalYearStatus.PLANNING].includes(current.status)) {
        const plans = await m.getRepository(BudgetPlan).findBy({ fiscalYearId: current.id });
        const planIds = plans.map((p) => p.id);
        if (planIds.length) {
          await m.getRepository(ReviewSubmission).update(
            { budgetPlanId: In(planIds), status: In([SubmissionStatus.PENDING, SubmissionStatus.IN_REVIEW]) },
            { status: SubmissionStatus.WITHDRAWN, decisionNote: 'Closed automatically: the fiscal year started' },
          );
          await m.getRepository(BudgetPlan).update(
            { id: In(planIds), status: BudgetPlanStatus.APPROVED },
            { status: BudgetPlanStatus.OPERATING, hasPendingAdjustment: false },
          );
          const operating = plans.filter((p) => p.status === BudgetPlanStatus.APPROVED).map((p) => p.id);
          if (operating.length) {
            const events = await m.getRepository(Event).find({ where: { budgetPlanId: In(operating) }, select: { id: true } });
            if (events.length) {
              await m.getRepository(Occurrence).update(
                { eventId: In(events.map((e) => e.id)), status: OccurrenceStatus.PLANNED },
                { status: OccurrenceStatus.SCHEDULED },
              );
            }
          }
          const notOperating = plans.length - operating.length;
          if (notOperating) this.logger.warn(`FY${year}: ${notOperating} plan(s) were not approved and will not operate`);
        }
        current.status = FiscalYearStatus.OPERATING;
        await fyRepo.save(current);
        this.logger.log(`FY${year} is now OPERATING`);
      }

      const previous = await fyRepo.findOneBy({ year: year - 1 });
      if (previous && previous.status === FiscalYearStatus.OPERATING) {
        await m.getRepository(BudgetPlan).update(
          { fiscalYearId: previous.id, status: BudgetPlanStatus.OPERATING },
          { status: BudgetPlanStatus.CLOSED },
        );
        previous.status = FiscalYearStatus.CLOSED;
        await fyRepo.save(previous);
        this.logger.log(`FY${year - 1} is now CLOSED`);
      }
    });
  }

  /** Job 2 – daily 00:10: a club created during the year (or missed) gets its plan for the planning year. */
  @Cron('10 0 * * *', { timeZone: TZ })
  async reconcilePlans(): Promise<void> {
    const next = await this.dataSource.getRepository(FiscalYear).findOneBy({ year: currentYear() + 1 });
    if (!next) return;
    const created = await this.planService.ensurePlans(next);
    if (created) this.logger.log(`Reconcile: created ${created} budget plan(s) for FY${next.year}`);
  }
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([FiscalYear, BudgetPlan, Event, Occurrence, ReviewSubmission]),
    BudgetPlanModule,
    ReportsModule,
  ],
  providers: [PlanningJobs, ReportingJobs],
})
export class JobsModule {}
