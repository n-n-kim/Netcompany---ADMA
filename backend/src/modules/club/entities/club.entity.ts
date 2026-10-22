import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, OneToMany } from 'typeorm';
import { ClubStatus } from '../enums/club-status.enum';
import { User } from '../../user/entities/user.entity';

@Entity('club')
export class Club extends BaseEntity {
  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar' })
  status: ClubStatus;

  @OneToMany(() => User, (user) => user.club)
  members: User[];
}

