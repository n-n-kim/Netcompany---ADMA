import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Vendor } from '../vendor/entities/vendor.entity';
import { AnnualPurchaseItemController } from './annual-purchase.controller';
import { AnnualPurchaseItem } from './entities/annual-purchase-item.entity';
import { AnnualPurchaseItemRepository } from './repositories/annual-purchase-item.repository';
import { AnnualPurchaseItemService } from './services/annual-purchase-item.service';

@Module({
  imports: [TypeOrmModule.forFeature([AnnualPurchaseItem, Vendor])],
  controllers: [AnnualPurchaseItemController],
  providers: [repositoryProvider(AnnualPurchaseItemRepository, AnnualPurchaseItem), AnnualPurchaseItemService],
})
export class AnnualPurchaseItemModule {}
