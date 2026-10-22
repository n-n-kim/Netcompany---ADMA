import { Injectable, NotFoundException } from '@nestjs/common';
import { ILike, FindOptionsWhere } from 'typeorm';
import { ClubRepository } from '../repositories/club.repository';
import { ClubListQueryDto } from '../dtos/queries/club-list-query.dto';
import { Club } from '../entities/club.entity';
import { PaginationResult } from 'src/common/repository/base.repository';

@Injectable()
export class ClubService {
  constructor(private readonly clubRepository: ClubRepository) {}

  async getClubList(query: ClubListQueryDto): Promise<PaginationResult<Club>> {
    const { page, limit, search, status } = query;

    const where: FindOptionsWhere<Club> = {};
    if (search) where.name = ILike(`%${search}%`);
    if (status) where.status = status;

    return this.clubRepository.findWithPagination({
      page,
      limit,
      where,
      order: { name: 'ASC' } as any,
    });
  }

  async getClubById(id: string): Promise<Club> {
    const club = await this.clubRepository.findOne({ where: { id } as any });
    if (!club) {
      throw new NotFoundException(`Club with id ${id} not found`);
    }
    return club;
  }
}


