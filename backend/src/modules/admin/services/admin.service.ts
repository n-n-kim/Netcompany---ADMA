import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleName } from 'src/common/enums/role-name.enum';
import { ROLE_PERMISSIONS } from 'src/common/permissions/role-permissions';
import { UserPayload } from 'src/common/types/user-payload';
import { Club } from '../../club/entities/club.entity';
import { User } from '../../user/entities/user.entity';
import { AdminUserListDto } from '../dto/queries/admin-user-list.dto';
import { UpdateAdminUserDto } from '../dto/requests/update-admin-user.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Club) private readonly clubs: Repository<Club>,
  ) {}

  async listUsers(query: AdminUserListDto) {
    const builder = this.users.createQueryBuilder('user')
      .leftJoinAndSelect('user.club', 'club')
      .orderBy('user.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    if (query.search) {
      builder.andWhere('(LOWER(user.name) LIKE :search OR LOWER(user.email) LIKE :search)', {
        search: `%${query.search.toLowerCase()}%`,
      });
    }
    if (query.roleName) builder.andWhere('user.roleName = :roleName', { roleName: query.roleName });
    if (query.clubId) builder.andWhere('user.clubId = :clubId', { clubId: query.clubId });
    if (query.isActive !== undefined) builder.andWhere('user.isActive = :isActive', { isActive: query.isActive });
    const [users, total] = await builder.getManyAndCount();
    return {
      users: users.map((user) => this.present(user)),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async updateUser(id: string, dto: UpdateAdminUserDto, actor: UserPayload) {
    const user = await this.users.findOne({ where: { id }, relations: { club: true } });
    if (!user) throw new NotFoundException('User not found');
    if (id === actor.userId && dto.isActive === false) {
      throw new ForbiddenException('You cannot deactivate your own account');
    }
    const nextRole = dto.roleName ?? user.roleName;
    const nextClubId = dto.clubId !== undefined ? dto.clubId : user.clubId;
    const isClubRole = [RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR].includes(nextRole);
    if (isClubRole && !nextClubId) throw new BadRequestException('Club Owner and Contributor must be assigned to a club');
    if (!isClubRole && nextClubId) throw new BadRequestException('System and board roles cannot be assigned to a club');
    if (nextClubId) {
      const club = await this.clubs.findOneBy({ id: nextClubId });
      if (!club) throw new BadRequestException('Club not found');
    }
    user.roleName = nextRole;
    user.clubId = nextClubId;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    const saved = await this.users.save(user);
    const reloaded = await this.users.findOne({ where: { id: saved.id }, relations: { club: true } });
    return this.present(reloaded!);
  }

  permissionMatrix() {
    return Object.values(RoleName).map((role) => ({ role, permissions: ROLE_PERMISSIONS[role] }));
  }

  configuration() {
    return {
      accountProvisioning: 'ADMIN_MANAGED',
      clubScopedRoles: [RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR],
      globalRoles: [RoleName.SYSTEM_ADMIN, RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER],
      authentication: {
        password: true,
        google: Boolean(process.env.GOOGLE_CLIENT_ID),
        refreshSessions: true,
        passwordReset: true,
      },
    };
  }

  private present(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      roleName: user.roleName,
      clubId: user.clubId,
      clubName: user.club?.name ?? null,
      isActive: user.isActive,
      googleLinked: Boolean(user.googleSubject),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
