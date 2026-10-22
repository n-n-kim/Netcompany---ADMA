import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RecurrenceRule } from './entities/recurrence-rule.entity';
import { RecurrenceRuleRepository } from './repositories/recurrence-rule.repository';
import { RecurrenceRuleService } from './services/recurrence-rule.service';
import { RecurrenceRuleController } from './recurrence-rule.controller';

@Module({
  imports: [TypeOrmModule.forFeature([RecurrenceRule])],
  controllers: [RecurrenceRuleController],
  providers: [
    {
      provide: RecurrenceRuleRepository,
      useFactory: (dataSource: DataSource) =>
        new RecurrenceRuleRepository(RecurrenceRule, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    RecurrenceRuleService,
  ],
  exports: [RecurrenceRuleRepository, RecurrenceRuleService],
})
export class RecurrenceRuleModule {}

