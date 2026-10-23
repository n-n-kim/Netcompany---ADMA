import { Entity, Column, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';

/** A supplier in the vendor list of a plan version. Event items and annual purchases pick from it. */
@Entity('vendor')
@Unique(['budgetPlanVersionId', 'lineageId'])
export class Vendor extends BaseEntity {

  @Column({ type: 'uuid', name: 'budget_plan_version_id' })
  budgetPlanVersionId: string;

  @ManyToOne(() => BudgetPlanVersion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_version_id' })
  budgetPlanVersion?: BudgetPlanVersion;

  /** Same vendor across versions (kept when a revision copies the version). */
  @Column({ type: 'uuid', name: 'lineage_id', default: () => 'gen_random_uuid()' })
  lineageId: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  address: string | null;

  @Column({ type: 'int', default: 0, name: 'sort_order' })
  sortOrder: number;

}
