import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  OneToMany,
  JoinColumn,
  Unique,
} from 'typeorm';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { EventIdentity } from '../../event-identity/entities/event-identity.entity';
import { RecurrenceRule } from '../../recurrence-rule/entities/recurrence-rule.entity';
import { AgendaItem } from '../../agenda-item/entities/agenda-item.entity';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { ContributorAssignment } from '../../contributor-assignment/entities/contributor-assignment.entity';

@Entity('event')
@Unique(['budgetPlanVersionId', 'eventIdentityId'])
export class Event {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'budget_plan_version_id' })
  budgetPlanVersionId: string;

  @ManyToOne(() => BudgetPlanVersion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'budget_plan_version_id' })
  budgetPlanVersion: BudgetPlanVersion;

  @Column({ type: 'uuid', name: 'event_identity_id' })
  eventIdentityId: string;

  @ManyToOne(() => EventIdentity)
  @JoinColumn({ name: 'event_identity_id' })
  eventIdentity: EventIdentity;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true, name: 'avatar_url' })
  avatarUrl: string | null;

  @Column({ type: 'varchar', length: 500 })
  location: string;

  @Column({ type: 'int', name: 'expected_participants' })
  expectedParticipants: number;

  @Column({ type: 'int', default: 0, name: 'sort_order' })
  sortOrder: number;

  @OneToOne(() => RecurrenceRule, (rule) => (rule as any).event)
  recurrenceRule: RecurrenceRule;

  @OneToMany(() => AgendaItem, (agenda) => (agenda as any).event)
  agendaItems: AgendaItem[];

  @OneToMany(() => Vendor, (vendor) => (vendor as any).event)
  vendors: Vendor[];

  @OneToMany(() => ContributorAssignment, (contrib) => (contrib as any).event)
  contributors: ContributorAssignment[];

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

