import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { FiscalYearController } from "./fiscal-year.controller";
import { FiscalYearRepository } from "./repositories/fiscal-year.repository";
import { FiscalYearService } from "./services/fiscal-year.service";
import { FiscalYear } from "./entities/fiscal-year.entity";

@Module({
  imports: [TypeOrmModule.forFeature([FiscalYear])],
  controllers: [FiscalYearController],
  providers: [
    {
      provide: FiscalYearRepository,
      useFactory: (dataSource: DataSource) => new FiscalYearRepository(FiscalYear, dataSource.createEntityManager()),
      inject: [DataSource],
    },
    FiscalYearService,
  ],
  exports: [FiscalYearRepository, FiscalYearService],
})
export class FiscalYearModule{}