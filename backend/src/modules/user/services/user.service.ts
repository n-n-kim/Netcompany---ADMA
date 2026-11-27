import { Injectable, NotFoundException } from '@nestjs/common';
import { ILike } from 'typeorm';
import { UserRepository } from '../repositories/user.repository';
import { UserListQueryDto } from '../dtos/queries/user-list-query.dto';
import { UserItemResponseDto } from '../dtos/responses/user-item-response.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { User } from '../entities/user.entity';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) { }

  private mapToItemResponse(entity: User): UserItemResponseDto {
    const response = new UserItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;
    response.name = entity.name;
    response.email = entity.email;
    response.roleName = entity.roleName;
    response.clubId = entity.clubId;
    response.clubName = entity.club?.name ?? null;
    response.isActive = entity.isActive;
    response.googleLinked = Boolean(entity.googleSubject);
    return response;
  }

  async getUserList(query: UserListQueryDto): Promise<PaginationResult<UserItemResponseDto>> {
    const { page, limit, search, clubId } = query;

    const where = { ...(search ? { name: ILike(`%${search}%`) } : {}), ...(clubId ? { clubId } : {}) };
    const [users, total] = await this.userRepository.findAndCount({
      where,
      relations: { club: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: users.map((user) => this.mapToItemResponse(user)),
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }


  async getUserById(id: string): Promise<UserItemResponseDto> {
    const user = await this.userRepository.findOne({ where: { id } as any, relations: { club: true } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return this.mapToItemResponse(user);
  }
}
