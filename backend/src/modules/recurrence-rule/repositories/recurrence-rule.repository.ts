import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';

@Injectable()
export class RecurrenceRuleRepository extends BaseRepository<RecurrenceRule> {}

