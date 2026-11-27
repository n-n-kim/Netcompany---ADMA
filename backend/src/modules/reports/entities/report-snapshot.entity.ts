import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { Club } from '../../club/entities/club.entity';
import { User } from '../../user/entities/user.entity';
import { ReportPeriod } from '../enums/report-period.enum';
import { ReportSnapshotStatus } from '../enums/report-snapshot-status.enum';

@Entity('report_snapshot')
export class ReportSnapshot extends BaseTimestampEntity {
  @Column({ type: 'varchar', length: 160, unique: true })
  key: string;

  @Column({ type: 'uuid', name: 'fiscal_year_id' })
  fiscalYearId: string;

  @ManyToOne(() => FiscalYear, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear?: FiscalYear;

  @Column({ type: 'uuid', name: 'club_id', nullable: true })
  clubId: string | null;

  @ManyToOne(() => Club, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'club_id' })
  club?: Club | null;

  @Column({ type: 'varchar', length: 10 })
  period: ReportPeriod;

  @Column({ type: 'date', name: 'period_start' })
  periodStart: string;

  @Column({ type: 'date', name: 'period_end' })
  periodEnd: string;

  @Column({ type: 'varchar', length: 20 })
  status: ReportSnapshotStatus;

  @Column({ type: 'jsonb', nullable: true })
  data: Record<string, unknown> | null;

  @Column({ type: 'text', name: 'failure_reason', nullable: true })
  failureReason: string | null;

  @Column({ type: 'uuid', name: 'generated_by', nullable: true })
  generatedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'generated_by' })
  generatedBy?: User | null;

  @Column({ type: 'timestamptz', name: 'generated_at' })
  generatedAt: Date;
}
