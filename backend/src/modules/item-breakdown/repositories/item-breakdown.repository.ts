import { BaseRepository } from 'src/common/repository/base.repository';
import { ItemBreakdown } from '../entities/item-breakdown.entity';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ItemBreakdownRepository extends BaseRepository<ItemBreakdown> {}

