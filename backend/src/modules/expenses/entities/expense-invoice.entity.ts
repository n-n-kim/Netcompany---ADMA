import { BaseEntity } from 'src/common/entities/base.entity';
import { BudgetPlan } from 'src/modules/budget-plans/entities/budget-plan.entity';
import { Club } from 'src/modules/club/entities/club.entity';
import { User } from 'src/modules/user/entities/user.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
  VersionColumn,
} from 'typeorm';
import { ExpenseInvoiceStatus } from '../enums/expense-invoice-status.enum';
import { ExpenseDocument } from './expense-document.entity';
import { ExpenseHistory } from './expense-history.entity';
import { ExpenseInvoiceItem } from './expense-invoice-item.entity';

@Entity('expense_invoice')
@Unique('UQ_expense_invoice_club_number', ['clubId', 'invoiceNumber'])
@Index('IDX_expense_invoice_status_submitted', ['status', 'submittedAt'])
@Index('IDX_expense_invoice_club_date', ['clubId', 'invoiceDate'])
export class ExpenseInvoice extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

  @Column({ type: 'uuid', name: 'club_id' })
  clubId: string;

  @ManyToOne(() => Club, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'club_id' })
  club: Club;

  @Column({ type: 'uuid', name: 'submitted_by' })
  submittedById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submitted_by' })
  submittedBy: User;

  @Column({ type: 'uuid', name: 'reviewed_by', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewedBy: User | null;

  @Column({ type: 'uuid', name: 'rejected_by', nullable: true })
  rejectedById: string | null;

  @Column({ type: 'varchar', length: 80, name: 'invoice_number' })
  invoiceNumber: string;

  @Column({ type: 'date', name: 'invoice_date' })
  invoiceDate: string;

  @Column({ type: 'varchar', length: 160, name: 'vendor_name' })
  vendorName: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'numeric', precision: 18, scale: 2, default: 0 })
  total: string;

  @Column({ type: 'varchar', length: 32, default: ExpenseInvoiceStatus.DRAFT })
  status: ExpenseInvoiceStatus;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ type: 'text', name: 'rejection_reason', nullable: true })
  rejectionReason: string | null;

  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', name: 'approved_at', nullable: true })
  approvedAt: Date | null;

  @Column({ type: 'timestamptz', name: 'rejected_at', nullable: true })
  rejectedAt: Date | null;

  @VersionColumn({ type: 'int', default: 1 })
  version: number;

  @OneToMany(() => ExpenseInvoiceItem, (item) => item.invoice)
  items: ExpenseInvoiceItem[];

  @OneToMany(() => ExpenseDocument, (document) => document.invoice)
  documents: ExpenseDocument[];

  @OneToMany(() => ExpenseHistory, (history) => history.invoice)
  history: ExpenseHistory[];
}
