import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { User } from '../../user/entities/user.entity';
import { EventFrequency } from '../enums/event-frequency.enum';
import type { RecurrenceRule } from '../services/recurrence/recurrence-rule';

@Entity('event')
export class Event extends BaseEntity {
  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan?: BudgetPlan;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  location: string | null;

  @Column({ type: 'int', name: 'expected_participants', default: 0 })
  expectedParticipants: number;

  /** ONCE: pick the date directly. WEEKLY / MONTHLY: rule first, then edit dates on the calendar. */
  @Column({ type: 'varchar', length: 10 })
  frequency: EventFrequency;

  /** Repeat pattern of a WEEKLY / MONTHLY event, null for ONCE. Range = start_date .. end_date. */
  @Column({ type: 'jsonb', name: 'recurrence_rule', nullable: true })
  recurrenceRule: RecurrenceRule | null;

  @Column({ type: 'date', name: 'start_date' })
  startDate: string;

  @Column({ type: 'date', name: 'end_date' })
  endDate: string;

  @Column({ type: 'time', name: 'start_time', nullable: true })
  startTime: string | null;

  @Column({ type: 'time', name: 'end_time', nullable: true })
  endTime: string | null;

  @Column({ type: 'varchar', length: 50, default: 'Asia/Ho_Chi_Minh' })
  timezone: string;

  @Column({ type: 'varchar', length: 10, name: 'approval_state', default: ApprovalState.DRAFT })
  approvalState: ApprovalState;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User | null;

}
