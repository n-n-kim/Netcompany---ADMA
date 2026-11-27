import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { Vendor } from './entities/vendor.entity';
import { Item } from '../item/entities/item.entity';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { EventVendor } from '../event-vendor/entities/event-vendor.entity';
import { VendorController } from './vendor.controller';
import { VendorRepository, VendorService } from './vendor.service';

@Module({
  imports: [TypeOrmModule.forFeature([Vendor, Item, AnnualPurchaseItem, EventVendor])],
  controllers: [VendorController],
  providers: [repositoryProvider(VendorRepository, Vendor), VendorService],
})
export class VendorModule {}
