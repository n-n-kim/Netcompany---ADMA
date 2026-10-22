import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { PlannedOccurrenceItem } from '../entities/planned-occurrence-item.entity';

@Injectable()
export class PlannedOccurrenceItemRepository extends BaseRepository<PlannedOccurrenceItem> {}

