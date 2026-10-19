import { User } from 'src/modules/user/entities/user.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExpenseHistoryEvent } from '../enums/expense-history-event.enum';
import { ExpenseInvoice } from './expense-invoice.entity';

@Entity('expense_history')
export class ExpenseHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'expense_invoice_id' })
  expenseInvoiceId: string;

  @ManyToOne(() => ExpenseInvoice, (invoice) => invoice.history, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'expense_invoice_id' })
  invoice: ExpenseInvoice;

  @Column({ type: 'uuid', name: 'actor_id' })
  actorId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: User;

  @Column({ type: 'varchar', length: 32, name: 'actor_role' })
  actorRole: string;

  @Column({ type: 'varchar', length: 64, name: 'event_type' })
  eventType: ExpenseHistoryEvent;

  @Column({ type: 'jsonb', name: 'before_data', nullable: true })
  beforeData: Record<string, unknown> | null;

  @Column({ type: 'jsonb', name: 'after_data', nullable: true })
  afterData: Record<string, unknown> | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}
