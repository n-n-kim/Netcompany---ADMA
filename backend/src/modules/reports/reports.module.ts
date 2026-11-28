import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { ExpenseInvoiceItem } from '../expense/entities/expense-invoice-item.entity';
import { ExpenseInvoice } from '../expense/entities/expense-invoice.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { ReportSnapshot } from './entities/report-snapshot.entity';
import { ReportSnapshotsController, ReportsController } from './reports.controller';
import { ReportsService } from './services/reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([FiscalYear, BudgetPlan, Club, ExpenseInvoice, ExpenseInvoiceItem, ReportSnapshot])],
  controllers: [ReportsController, ReportSnapshotsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
