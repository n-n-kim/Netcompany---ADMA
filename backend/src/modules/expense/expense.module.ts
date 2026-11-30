import { Module } from '@nestjs/common';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { ItemSelection } from '../item-selection/entities/item-selection.entity';
import { FiscalYear } from '../fiscal-year/entities/fiscal-year.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlanAccessModule } from 'src/common/access/plan-access.module';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { ItemCategory } from '../item-category/entities/item-category.entity';
import { Item } from '../item/entities/item.entity';
import { User } from '../user/entities/user.entity';
import { ExpenseHistory } from './entities/expense-history.entity';
import { ExpenseInvoiceItem } from './entities/expense-invoice-item.entity';
import { ExpenseInvoice } from './entities/expense-invoice.entity';
import { ExpenseDashboardController, ExpenseInvoiceController, ExpenseReferenceController } from './expense.controller';
import { ExpenseInvoiceItemRepository } from './repositories/expense-invoice-item.repository';
import { ExpenseInvoiceRepository } from './repositories/expense-invoice.repository';
import { ExpenseService } from './services/expense.service';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [TypeOrmModule.forFeature([ExpenseInvoice, ExpenseInvoiceItem, ExpenseHistory, BudgetPlan, Club, User, Item, Event, ItemCategory, AnnualPurchaseItem, Occurrence, ItemSelection, FiscalYear]), PlanAccessModule, NotificationModule],
  controllers: [ExpenseInvoiceController, ExpenseDashboardController, ExpenseReferenceController],
  providers: [repositoryProvider(ExpenseInvoiceRepository, ExpenseInvoice), repositoryProvider(ExpenseInvoiceItemRepository, ExpenseInvoiceItem), ExpenseService],
  exports: [ExpenseService],
})
export class ExpenseModule {}

