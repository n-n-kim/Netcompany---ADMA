import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { User } from '../../user/entities/user.entity';
import { ExpenseInvoice } from './expense-invoice.entity';

@Entity('expense_history')
export class ExpenseHistory extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'expense_invoice_id' }) expenseInvoiceId: string;
  @ManyToOne(() => ExpenseInvoice, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'expense_invoice_id' }) invoice?: ExpenseInvoice;
  @Column({ type: 'uuid', name: 'actor_id' }) actorId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'actor_id' }) actor?: User;
  @Column({ type: 'varchar', length: 30, name: 'event_type' }) eventType: string;
  @Column({ type: 'jsonb', name: 'before_data', nullable: true }) beforeData: Record<string, unknown> | null;
  @Column({ type: 'jsonb', name: 'after_data', nullable: true }) afterData: Record<string, unknown> | null;
  @Column({ type: 'text', nullable: true }) note: string | null;
}

