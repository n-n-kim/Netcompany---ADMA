import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Event } from './entities/event.entity';
import { EventRepository } from './repositories/event.repository';
import { EventService } from './services/event.service';
import { RecurrencePreviewService } from './services/recurrence-preview.service';
import { EventController } from './event.controller';
import { RecurrencePreviewController } from './recurrence-preview.controller';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { EventItem } from '../event-item/entities/event-item.entity';
import { RecurrenceRule } from '../recurrence-rule/entities/recurrence-rule.entity';
import { RecurrenceException } from '../recurrence-exception/entities/recurrence-exception.entity';

// Các entity khác chỉ dùng để kiểm tra quyền / tính toán nội bộ nên đăng ký bằng
// forFeature thay vì import module của chúng (tránh phụ thuộc vòng giữa các module event).
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Event,
      EventItem,
      BudgetPlanVersion,
      BudgetPlan,
      FiscalYear,
      RecurrenceRule,
      RecurrenceException,
    ]),
  ],
  controllers: [EventController, RecurrencePreviewController],
  providers: [
    {
      provide: EventRepository,
      useFactory: (dataSource: DataSource) =>
        new EventRepository(Event, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    EventService,
    RecurrencePreviewService,
  ],
  exports: [EventRepository, EventService],
})
export class EventModule {}
