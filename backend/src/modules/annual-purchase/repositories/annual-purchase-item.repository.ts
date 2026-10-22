import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { AnnualPurchaseItem } from '../entities/annual-purchase-item.entity';

@Injectable()
export class AnnualPurchaseItemRepository extends BaseRepository<AnnualPurchaseItem> {}

