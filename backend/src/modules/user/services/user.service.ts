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
    return response;
  }

  async getUserList(query: UserListQueryDto): Promise<PaginationResult<UserItemResponseDto>> {
    const { page, limit, search, clubId } = query;

    const result = await this.userRepository.findWithPagination({
      page,
      limit,
      where: {
        ...(search ? { name: ILike(`%${search}%`) } : {}),
        ...(clubId ? { clubId } : {}),
      },
      order: { createdAt: 'DESC' } as any,
    });

    return {
      data: result.data.map((user) => this.mapToItemResponse(user)),
      pagination: result.pagination,
    };
  }


  async getUserById(id: string): Promise<UserItemResponseDto> {
    const user = await this.userRepository.findOne({ where: { id } as any });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return this.mapToItemResponse(user);
  }
}
