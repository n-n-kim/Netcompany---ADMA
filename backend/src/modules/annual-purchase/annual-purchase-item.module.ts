import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AnnualPurchaseItem } from './entities/annual-purchase-item.entity';
import { AnnualPurchaseItemRepository } from './repositories/annual-purchase-item.repository';
import { AnnualPurchaseItemService } from './services/annual-purchase-item.service';
import { AnnualPurchaseItemController } from './annual-purchase-item.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AnnualPurchaseItem])],
  controllers: [AnnualPurchaseItemController],
  providers: [
    {
      provide: AnnualPurchaseItemRepository,
      useFactory: (dataSource: DataSource) =>
        new AnnualPurchaseItemRepository(AnnualPurchaseItem, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    AnnualPurchaseItemService,
  ],
  exports: [AnnualPurchaseItemRepository, AnnualPurchaseItemService],
})
export class AnnualPurchaseItemModule {}

