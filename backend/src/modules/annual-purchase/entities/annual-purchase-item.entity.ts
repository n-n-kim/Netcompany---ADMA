import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';

@Entity('annual_purchase_item')
@Unique(['budgetPlanVersionId', 'lineageId'])
export class AnnualPurchaseItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'budget_plan_version_id' })
  budgetPlanVersionId: string;

  @ManyToOne(() => BudgetPlanVersion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_version_id' })
  budgetPlanVersion: BudgetPlanVersion;

  @Column({ type: 'uuid', name: 'lineage_id', default: () => 'gen_random_uuid()' })
  lineageId: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  quantity: number;

  @Column({
    type: 'numeric',
    precision: 15,
    scale: 2,
    name: 'unit_price',
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  unitPrice: number;

  @Column({ type: 'int', default: 0, name: 'sort_order' })
  sortOrder: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

