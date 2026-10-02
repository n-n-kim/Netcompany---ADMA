import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BudgetPlanGroupType } from '../enums/budget-plan-group-type.enum';
import { BudgetPlanScheduleType } from '../enums/budget-plan-schedule-type.enum';
import { BudgetPlan } from './budget-plan.entity';
import { BudgetPlanItem } from './budget-plan-item.entity';

@Entity('budget_plan_group')
export class BudgetPlanGroup {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'budget_plan_id' })
  budgetPlanId: string;

  @ManyToOne(() => BudgetPlan, (plan) => plan.groups, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'budget_plan_id' })
  budgetPlan: BudgetPlan;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 24 })
  type: BudgetPlanGroupType;

  @Column({ type: 'varchar', length: 24, name: 'schedule_type', nullable: true })
  scheduleType: BudgetPlanScheduleType | null;

  @Column({ type: 'date', name: 'start_date', nullable: true })
  startDate: string | null;

  @Column({ type: 'date', name: 'end_date', nullable: true })
  endDate: string | null;

  @Column({ type: 'int', nullable: true })
  participants: number | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ type: 'numeric', precision: 18, scale: 0, default: 0 })
  subtotal: string;

  @OneToMany(() => BudgetPlanItem, (item) => item.group, {
    cascade: false,
  })
  items: BudgetPlanItem[];

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
