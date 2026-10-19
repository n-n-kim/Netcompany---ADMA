import { BudgetPlanItem } from 'src/modules/budget-plans/entities/budget-plan-item.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ExpenseInvoice } from './expense-invoice.entity';

@Entity('expense_invoice_item')
export class ExpenseInvoiceItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'expense_invoice_id' })
  expenseInvoiceId: string;

  @ManyToOne(() => ExpenseInvoice, (invoice) => invoice.items, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'expense_invoice_id' })
  invoice: ExpenseInvoice;

  @Column({ type: 'uuid', name: 'budget_plan_item_id', nullable: true })
  budgetPlanItemId: string | null;

  @ManyToOne(() => BudgetPlanItem, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'budget_plan_item_id' })
  budgetPlanItem: BudgetPlanItem | null;

  @Column({ type: 'varchar', length: 240 })
  description: string;

  @Column({ type: 'varchar', length: 100 })
  category: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'actual_quantity' })
  actualQuantity: string;

  @Column({ type: 'varchar', length: 40 })
  unit: string;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'actual_unit_price' })
  actualUnitPrice: string;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'actual_amount' })
  actualAmount: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
