import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRepository } from '../repositories/user.repository';
import { UserListQueryDto } from '../dtos/queries/user-list-query.dto';
import { UserItemResponseDto } from '../dtos/responses/user-item-response.dto';
import { User } from '../entities/user.entity';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  private mapToItemResponse(entity: User): UserItemResponseDto {
    const response = new UserItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;
    response.name = entity.name;
    response.email = entity.email;
    response.role = entity.role;
    response.roleName = entity.roleName;
    response.clubId = entity.clubId;
    return response;
  }

  async getUserList(query: UserListQueryDto) {
    const limit = query.limit ?? 10;
    const users = await this.userRepository.getListWithLazyLoad(query);

    return {
      userList: users.map((item) => this.mapToItemResponse(item)),
      lazyPagination: {
        hasNext: users.length === limit,
        lastItem: users.length !== 0 ? users[users.length - 1].id : null,
      },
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
