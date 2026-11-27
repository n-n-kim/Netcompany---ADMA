import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { RoleName } from 'src/common/enums/role-name.enum';
import { Club } from '../../club/entities/club.entity';

@Entity('user')
export class User extends BaseEntity {
  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar', unique: true })
  email: string;

  @Column({ type: 'varchar' })
  password: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'varchar', name: 'google_subject', nullable: true, unique: true })
  googleSubject: string | null;

  @Column({ type: 'varchar', name: 'password_reset_hash', nullable: true })
  passwordResetHash: string | null;

  @Column({ type: 'timestamptz', name: 'password_reset_expires_at', nullable: true })
  passwordResetExpiresAt: Date | null;

  @Column({ type: 'varchar', name: 'role_name', nullable: true })
  roleName: RoleName;

  @Column({ type: 'uuid', name: 'club_id', nullable: true })
  clubId: string | null;

  @ManyToOne(() => Club, (club) => club.members, { nullable: true })
  @JoinColumn({ name: 'club_id' })
  club: Club;
}
