import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Vendor } from './entities/vendor.entity';
import { VendorRepository } from './repositories/vendor.repository';
import { VendorService } from './services/vendor.service';
import { VendorController } from './vendor.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Vendor])],
  controllers: [VendorController],
  providers: [
    {
      provide: VendorRepository,
      useFactory: (dataSource: DataSource) =>
        new VendorRepository(Vendor, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    VendorService,
  ],
  exports: [VendorRepository, VendorService],
})
export class VendorModule {}

