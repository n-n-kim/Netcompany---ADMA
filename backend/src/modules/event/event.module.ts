import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Event } from './entities/event.entity';
import { EventRepository } from './repositories/event.repository';
import { EventService } from './services/event.service';
import { EventController } from './event.controller';
import { RecurrenceRuleModule } from '../recurrence-rule/recurrence-rule.module';
import { EventIdentityModule } from '../event-identity/event-identity.module';
import { AgendaItemModule } from '../agenda-item/agenda-item.module';
import { VendorModule } from '../vendor/vendor.module';
import { ContributorAssignmentModule } from '../contributor-assignment/contributor-assignment.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Event]),
    RecurrenceRuleModule,
    EventIdentityModule,
    AgendaItemModule,
    VendorModule,
    ContributorAssignmentModule,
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

