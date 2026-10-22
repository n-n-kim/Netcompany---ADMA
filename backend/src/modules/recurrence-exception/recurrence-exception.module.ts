import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RecurrenceException } from './entities/recurrence-exception.entity';
import { RecurrenceExceptionRepository } from './repositories/recurrence-exception.repository';
import { RecurrenceExceptionService } from './services/recurrence-exception.service';
import { RecurrenceExceptionController } from './recurrence-exception.controller';
import { RecurrenceRuleModule } from '../recurrence-rule/recurrence-rule.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RecurrenceException]),
    RecurrenceRuleModule,
  ],
  controllers: [RecurrenceExceptionController],
  providers: [
    {
      provide: RecurrenceExceptionRepository,
      useFactory: (dataSource: DataSource) =>
        new RecurrenceExceptionRepository(RecurrenceException, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    RecurrenceExceptionService,
  ],
  exports: [RecurrenceExceptionRepository, RecurrenceExceptionService],
})
export class RecurrenceExceptionModule {}

