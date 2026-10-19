import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExpenseInvoice } from './expense-invoice.entity';

@Entity('expense_document')
export class ExpenseDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'expense_invoice_id' })
  expenseInvoiceId: string;

  @ManyToOne(() => ExpenseInvoice, (invoice) => invoice.documents, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'expense_invoice_id' })
  invoice: ExpenseInvoice;

  @Column({ type: 'varchar', length: 255, name: 'file_name' })
  fileName: string;

  @Column({ type: 'varchar', length: 120, name: 'content_type' })
  contentType: string;

  @Column({ type: 'bigint', name: 'file_size' })
  fileSize: string;

  @Column({ type: 'varchar', length: 255, name: 'storage_name' })
  storageName: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
