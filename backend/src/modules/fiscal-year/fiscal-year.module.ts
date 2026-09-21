import { Module } from "@nestjs/common";
import { FiscalYearController } from "./fiscal-year.controller";
import { FiscalYearRepository } from "./repositories/fiscal-year.repository";
import { FiscalYearService } from "./services/fiscal-year.service";

@Module({
  imports: [],
  controllers: [FiscalYearController],
  providers: [FiscalYearRepository, FiscalYearService],
  exports: [FiscalYearRepository, FiscalYearService],
})
export class FiscalYearModule{}