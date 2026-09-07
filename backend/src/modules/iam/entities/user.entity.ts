import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Club } from '../../clubs/entities/club.entity';

export const APP_ROLES = ['system_admin', 'chairman', 'financial_controller', 'club_owner', 'contributor'] as const;
export type AppRole = typeof APP_ROLES[number];

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 254, unique: true }) email: string;
  @Column({ length: 120 }) name: string;
  @Column({ name: 'password_hash', type: 'text', nullable: true, select: false }) passwordHash: string | null;
  @Column({ name: 'google_subject', type: 'varchar', length: 255, nullable: true, unique: true }) googleSubject: string | null;
  @Column({ length: 32, default: 'contributor' }) role: AppRole;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @Column({ name: 'club_id', type: 'uuid', nullable: true }) clubId: string | null;
  @ManyToOne(() => Club, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'club_id' }) club: Club | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
