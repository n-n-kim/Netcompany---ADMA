import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { numericTransformer } from 'src/common/transformers/numeric.transformer';
import { Club } from '../../club/entities/club.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { AdhocRequestStatus } from '../enums/adhoc-request-status.enum';

/**
 * A club asks, during the operation year, to add events outside its annual plan.
 * Belongs to the club and to the fiscal year being operated (not to a budget plan);
 * its events carry adhoc_request_id. Reviewed like a plan through review_submission.
 */
@Entity('adhoc_request')
export class AdhocRequest extends BaseEntity {
  /** e.g. AH-2026-GAM-01 */
  @Column({ type: 'varchar', length: 40 })
  code: string;

  @Column({ type: 'uuid', name: 'club_id' })
  clubId: string;

  @ManyToOne(() => Club)
  @JoinColumn({ name: 'club_id' })
  club?: Club;

  @Column({ type: 'uuid', name: 'fiscal_year_id' })
  fiscalYearId: string;

  @ManyToOne(() => FiscalYear)
  @JoinColumn({ name: 'fiscal_year_id' })
  fiscalYear?: FiscalYear;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'varchar', length: 20, default: AdhocRequestStatus.DRAFT })
  status: AdhocRequestStatus;

  @Column({ type: 'uuid', name: 'latest_submission_id', nullable: true })
  latestSubmissionId: string | null;

  @Column({ type: 'uuid', name: 'approved_submission_id', nullable: true })
  approvedSubmissionId: string | null;

  @Column({ type: 'numeric', precision: 18, scale: 2, name: 'approved_total', nullable: true, transformer: numericTransformer })
  approvedTotal: number | null;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdById: string | null;
}
