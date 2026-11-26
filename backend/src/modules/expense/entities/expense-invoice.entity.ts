import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { Club } from '../../club/entities/club.entity';
import { User } from '../../user/entities/user.entity';
import { ExpenseStatus } from '../enums/expense-status.enum';

@Entity('expense_invoice')
export class ExpenseInvoice extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' }) budgetPlanId: string;
  @ManyToOne(() => BudgetPlan) @JoinColumn({ name: 'budget_plan_id' }) budgetPlan?: BudgetPlan;
  @Column({ type: 'uuid', name: 'club_id' }) clubId: string;
  @ManyToOne(() => Club) @JoinColumn({ name: 'club_id' }) club?: Club;
  @Column({ type: 'uuid', name: 'submitted_by' }) submittedById: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'submitted_by' }) submitter?: User;
  @Column({ type: 'uuid', name: 'reviewed_by', nullable: true }) reviewedById: string | null;
  @ManyToOne(() => User, { nullable: true }) @JoinColumn({ name: 'reviewed_by' }) reviewer?: User | null;
  @Column({ type: 'varchar', length: 80, name: 'invoice_number' }) invoiceNumber: string;
  @Column({ type: 'date', name: 'invoice_date' }) invoiceDate: string;
  @Column({ type: 'varchar', length: 200, name: 'vendor_name' }) vendorName: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ type: 'numeric', precision: 18, scale: 2, transformer: numericTransformer }) total: number;
  @Column({ type: 'varchar', length: 20, default: ExpenseStatus.DRAFT }) status: ExpenseStatus;
  @Column({ type: 'int', default: 1 }) version: number;
  @Column({ type: 'timestamptz', name: 'submitted_at', nullable: true }) submittedAt: Date | null;
  @Column({ type: 'timestamptz', name: 'reviewed_at', nullable: true }) reviewedAt: Date | null;
  @Column({ type: 'text', name: 'rejection_reason', nullable: true }) rejectionReason: string | null;
}

