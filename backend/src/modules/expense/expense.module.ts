import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { PlanAccessModule } from 'src/common/access/plan-access.module';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { Club } from '../club/entities/club.entity';
import { Event } from '../event/entities/event.entity';
import { Item } from '../item/entities/item.entity';
import { ItemCategory } from '../item-category/entities/item-category.entity';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { User } from '../user/entities/user.entity';
import { ExpenseDashboardController, ExpenseInvoiceController, ExpenseReferenceController } from './expense.controller';
import { ExpenseHistory } from './entities/expense-history.entity';
import { ExpenseInvoiceItem } from './entities/expense-invoice-item.entity';
import { ExpenseInvoice } from './entities/expense-invoice.entity';
import { ExpenseInvoiceItemRepository, ExpenseInvoiceRepository, ExpenseService } from './expense.service';

@Module({
  imports: [TypeOrmModule.forFeature([ExpenseInvoice, ExpenseInvoiceItem, ExpenseHistory, BudgetPlan, Club, User, Item, Event, ItemCategory, AnnualPurchaseItem]), PlanAccessModule],
  controllers: [ExpenseInvoiceController, ExpenseDashboardController, ExpenseReferenceController],
  providers: [repositoryProvider(ExpenseInvoiceRepository, ExpenseInvoice), repositoryProvider(ExpenseInvoiceItemRepository, ExpenseInvoiceItem), ExpenseService],
  exports: [ExpenseService],
})
export class ExpenseModule {}

