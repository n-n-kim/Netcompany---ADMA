import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { RecurrenceException } from '../entities/recurrence-exception.entity';

@Injectable()
export class RecurrenceExceptionRepository extends BaseRepository<RecurrenceException> {}

