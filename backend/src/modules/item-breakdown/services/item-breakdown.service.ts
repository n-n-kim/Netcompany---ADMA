import { Injectable } from '@nestjs/common';
import { ItemBreakdownRepository } from '../repositories/item-breakdown.repository';
import { ItemBreakdownQueryDto } from '../dtos/queries/item-breakdown-query.dto';
import { ItemBreakdownResponseDto } from '../dtos/responses/item-breakdown-response.dto';
import { ItemBreakdown } from '../entities/item-breakdown.entity';

@Injectable()
export class ItemBreakdownService {
  constructor(private readonly itemBreakdownRepository: ItemBreakdownRepository) {}

  private mapToDto(entity: ItemBreakdown): ItemBreakdownResponseDto {
    const dto = new ItemBreakdownResponseDto();
    dto.id = entity.id;
    dto.name = entity.name;
    dto.description = entity.description;
    dto.type = entity.type;
    dto.sortOrder = entity.sortOrder;
    dto.isActive = entity.isActive;
    dto.createdAt = entity.createdAt;
    dto.updatedAt = entity.updatedAt;
    return dto;
  }

  async getBreakdowns(query: ItemBreakdownQueryDto): Promise<ItemBreakdownResponseDto[]> {
    const where: any = { isActive: true };
    if (query.type) {
      where.type = query.type;
    }

    const items = await this.itemBreakdownRepository.find({
      where,
      order: { sortOrder: 'ASC', name: 'ASC' },
    });

    return items.map((item) => this.mapToDto(item));
  }
}

