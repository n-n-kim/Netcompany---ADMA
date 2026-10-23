import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Vendor } from './entities/vendor.entity';
import { VendorRepository } from './repositories/vendor.repository';
import { VendorService } from './services/vendor.service';
import { VendorController } from './vendor.controller';
import { BudgetPlanVersion } from '../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Vendor, BudgetPlanVersion, BudgetPlan, FiscalYear])],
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
