import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { User } from '../../user/entities/user.entity';
import { FiscalYearStatus } from '../enums/fiscal-year-status.enum';

/** FY<N> is planned during year N and operated in N+1. */
@Entity('fiscal_year')
export class FiscalYear extends BaseEntity {
  @Column({ type: 'smallint', unique: true })
  year: number;

  @Column({ type: 'varchar', length: 20, default: FiscalYearStatus.DRAFT })
  status: FiscalYearStatus;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    name: 'target_budget_pool',
    default: 0,
    transformer: numericTransformer,
  })
  targetBudgetPool: number;

  @Column({ type: 'date', name: 'planning_open_date' })
  planningOpenDate: string;

  @Column({ type: 'date', name: 'planning_deadline_date' })
  planningDeadlineDate: string;

  @Column({ type: 'timestamptz', name: 'published_at', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'uuid', name: 'published_by', nullable: true })
  publishedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'published_by' })
  publishedBy?: User | null;
}
