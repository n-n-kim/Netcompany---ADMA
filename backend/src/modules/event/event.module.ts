import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Event } from './entities/event.entity';
import { EventRepository } from './repositories/event.repository';
import { EventService } from './services/event.service';
import { EventController } from './event.controller';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';

// Các entity khác chỉ dùng để kiểm tra quyền / tính toán nội bộ nên đăng ký bằng
// forFeature thay vì import module của chúng (tránh phụ thuộc vòng giữa các module event).
@Module({
  imports: [
    TypeOrmModule.forFeature([Event, BudgetPlan, FiscalYear, Occurrence]),
  ],
  controllers: [EventController],
  providers: [
    {
      provide: EventRepository,
      useFactory: (dataSource: DataSource) =>
        new EventRepository(Event, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    EventService,
  ],
  exports: [EventRepository, EventService],
})
export class EventModule {}
