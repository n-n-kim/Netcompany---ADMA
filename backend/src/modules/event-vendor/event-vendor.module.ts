import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Item } from '../item/entities/item.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { EventVendor } from './entities/event-vendor.entity';
import { EventVendorController } from './event-vendor.controller';
import { EventVendorService } from './services/event-vendor.service';

@Module({
  imports: [TypeOrmModule.forFeature([EventVendor, Vendor, Item])],
  controllers: [EventVendorController],
  providers: [EventVendorService],
})
export class EventVendorModule {}
