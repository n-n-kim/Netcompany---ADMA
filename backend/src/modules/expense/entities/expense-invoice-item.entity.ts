import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Item } from '../../item/entities/item.entity';
import { AnnualPurchaseItem } from '../../annual-purchase/entities/annual-purchase-item.entity';
import { ExpenseInvoice } from './expense-invoice.entity';

@Entity('expense_invoice_item')
export class ExpenseInvoiceItem extends BaseEntity {
  @Column({ type: 'uuid', name: 'expense_invoice_id' }) expenseInvoiceId: string;
  @ManyToOne(() => ExpenseInvoice, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'expense_invoice_id' }) invoice?: ExpenseInvoice;
  @Column({ type: 'uuid', name: 'item_id', nullable: true }) itemId: string | null;
  @ManyToOne(() => Item, { nullable: true }) @JoinColumn({ name: 'item_id' }) item?: Item | null;
  @Column({ type: 'uuid', name: 'annual_purchase_item_id', nullable: true }) annualPurchaseItemId: string | null;
  @ManyToOne(() => AnnualPurchaseItem, { nullable: true }) @JoinColumn({ name: 'annual_purchase_item_id' }) annualPurchaseItem?: AnnualPurchaseItem | null;
  @Column({ type: 'varchar', length: 250 }) description: string;
  @Column({ type: 'varchar', length: 150, name: 'category_name', nullable: true }) categoryName: string | null;
  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'actual_quantity', transformer: numericTransformer }) actualQuantity: number;
  @Column({ type: 'varchar', length: 30, nullable: true }) unit: string | null;
  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'actual_unit_price', transformer: numericTransformer }) actualUnitPrice: number;
  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'actual_amount', transformer: numericTransformer }) actualAmount: number;
}

