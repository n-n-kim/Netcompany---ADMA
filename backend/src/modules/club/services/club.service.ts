import { Injectable, NotFoundException } from '@nestjs/common';
import { ClubRepository } from '../repositories/club.repository';
import { ClubListQueryDto } from '../dtos/queries/club-list-query.dto';
import { ClubItemResponseDto } from '../dtos/responses/club-item-response.dto';
import { Club } from '../entities/club.entity';

@Injectable()
export class ClubService {
  constructor(private readonly clubRepository: ClubRepository) {}

  private mapToItemResponse(entity: Club): ClubItemResponseDto {
    const response = new ClubItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;
    response.name = entity.name;
    response.status = entity.status;
    return response;
  }

  async getClubList(query: ClubListQueryDto) {
    const limit = query.limit ?? 10;
    const clubs = await this.clubRepository.getListWithLazyLoad(query);

    return {
      clubList: clubs.map((item) => this.mapToItemResponse(item)),
      lazyPagination: {
        hasNext: clubs.length === limit,
        lastItem: clubs.length !== 0 ? clubs[clubs.length - 1].id : null,
      },
    };
  }

  async getClubById(id: string): Promise<ClubItemResponseDto> {
    const club = await this.clubRepository.findOne({ where: { id } as any });
    if (!club) {
      throw new NotFoundException(`Club with id ${id} not found`);
    }
    return this.mapToItemResponse(club);
  }

  async getClubMembers(clubId: string) {
    const club = await this.clubRepository.findOne({
      where: { id: clubId } as any,
      relations: ['members'],
    });
    if (!club) {
      throw new NotFoundException(`Club with id ${clubId} not found`);
    }
    return (club.members || []).map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      roleName: m.roleName,
    }));
  }
}


