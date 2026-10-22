import { Injectable } from '@nestjs/common';
import { ILike } from 'typeorm';
import { BaseRepository } from 'src/common/repository/base.repository';
import { Club } from '../entities/club.entity';
import { ClubStatus } from '../enums/club-status.enum';

@Injectable()
export class ClubRepository extends BaseRepository<Club> {

  async getListWithLazyLoad({
    limit = 10,
    search,
    status,
  }: {
    limit?: number;
    search?: string;
    status?: ClubStatus;
  }) {
    const where: any = {};

    if (search) {
      where.name = ILike(`%${search}%`);
    }

    if (status) {
      where.status = status;
    }

    const clubList = await this.find({
      where,
      order: { createdAt: 'DESC' },
      take: limit,
    });

    return clubList;
  }
}

