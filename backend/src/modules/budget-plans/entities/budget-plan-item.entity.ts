import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BudgetPlanGroup } from './budget-plan-group.entity';

export interface MonthlyAllocation {
  month: number;
  amount: string;
}

@Entity('budget_plan_item')
export class BudgetPlanItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'group_id' })
  groupId: string;

  @ManyToOne(() => BudgetPlanGroup, (group) => group.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'group_id' })
  group: BudgetPlanGroup;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  category: string;

  @Column({ type: 'varchar', length: 40 })
  unit: string;

  @Column({ type: 'numeric', precision: 18, scale: 0, name: 'unit_price' })
  unitPrice: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  quantity: string;

  @Column({ type: 'int', default: 1 })
  occurrences: number;

  @Column({ type: 'int', nullable: true })
  participants: number | null;

  @Column({ type: 'int', array: true, name: 'active_months', default: () => "'{}'" })
  activeMonths: number[];

  @Column({ type: 'jsonb', name: 'monthly_allocations', default: () => "'[]'::jsonb" })
  monthlyAllocations: MonthlyAllocation[];

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'numeric', precision: 18, scale: 0, name: 'line_total' })
  lineTotal: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
