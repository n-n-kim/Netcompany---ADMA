import { Injectable } from '@nestjs/common';
import { ILike } from 'typeorm';
import { BaseRepository } from 'src/common/repository/base.repository';
import { User } from '../entities/user.entity';

@Injectable()
export class UserRepository extends BaseRepository<User> {

  async getListWithLazyLoad({
    limit = 10,
    search,
    cursor,
  }: {
    limit?: number;
    search?: string;
    cursor?: string;
  }) {
    const where: any = {};

    if (search) {
      where.name = ILike(`%${search}%`);
    }

    const userList = await this.find({
      where,
      order: { createdAt: 'DESC' },
      take: limit,
    });

    return userList;
  }
}

