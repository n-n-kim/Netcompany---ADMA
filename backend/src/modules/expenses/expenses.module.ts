import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetPlansModule } from '../budget-plans/budget-plans.module';
import { UserModule } from '../user/user.module';
import { ExpenseDocument } from './entities/expense-document.entity';
import { ExpenseHistory } from './entities/expense-history.entity';
import { ExpenseInvoiceItem } from './entities/expense-invoice-item.entity';
import { ExpenseInvoice } from './entities/expense-invoice.entity';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './services/expenses.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ExpenseInvoice, ExpenseInvoiceItem, ExpenseDocument, ExpenseHistory]),
    BudgetPlansModule,
    UserModule,
  ],
  controllers: [ExpensesController],
  providers: [ExpensesService],
})
export class ExpensesModule {}
