import { Entity, Column } from 'typeorm';
import { BaseTimestampEntity } from 'src/common/entities/base.entity';
import { CancellationStatus } from '../enums/cancellation-status.enum';

/** The club asks to call a session off; Chairman / FC approves (session CANCELLED) or rejects. */
@Entity('cancellation_request')
export class CancellationRequest extends BaseTimestampEntity {
  @Column({ type: 'uuid', name: 'occurrence_id' })
  occurrenceId: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'varchar', length: 10, default: CancellationStatus.PENDING })
  status: CancellationStatus;

  @Column({ type: 'uuid', name: 'requested_by', nullable: true })
  requestedBy: string | null;

  @Column({ type: 'uuid', name: 'decided_by', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'timestamptz', name: 'decided_at', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'text', name: 'decision_note', nullable: true })
  decisionNote: string | null;
}
