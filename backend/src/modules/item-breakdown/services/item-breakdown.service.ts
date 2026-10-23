import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { FindOptionsWhere, In } from 'typeorm';
import { ItemBreakdownRepository } from '../repositories/item-breakdown.repository';
import { ItemBreakdown } from '../entities/item-breakdown.entity';
import { ItemBreakdownListQuery } from '../dtos/queries/item-breakdown-list-query.dto';
import { CreateItemBreakdownBody } from '../dtos/requests/create-item-breakdown.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isClubOwner } from 'src/common/utils/role';

/**
 * Budget categories. A few are seeded by the migration; a club owner can add more by name.
 * They are shared by every club (one list), so a name exists only once per type.
 */
@Injectable()
export class ItemBreakdownService {
  constructor(private readonly itemBreakdownRepository: ItemBreakdownRepository) {}

  async findAll(query: ItemBreakdownListQuery): Promise<PaginationResult<ItemBreakdown>> {
    const where: FindOptionsWhere<ItemBreakdown> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.name !== undefined) where.name = query.name;
    if (query.description !== undefined) where.description = query.description;
    if (query.type) where.type = query.type;
    if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    return this.itemBreakdownRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', name: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  async create(body: CreateItemBreakdownBody, currentUser: UserPayload): Promise<ItemBreakdown> {
    if (!isClubOwner(currentUser)) {
      throw new ForbiddenException('Only a club owner can create a breakdown');
    }

    const sameType = await this.itemBreakdownRepository.findBy({ type: body.type });
    if (sameType.some((b) => b.name.trim().toLowerCase() === body.name.toLowerCase())) {
      throw new ConflictException('A breakdown with this name already exists');
    }

    return this.itemBreakdownRepository.save(
      this.itemBreakdownRepository.create({
        name: body.name,
        description: body.description ?? null,
        type: body.type,
        sortOrder: Math.max(0, ...sameType.map((b) => b.sortOrder)) + 1,
        isActive: true,
      }),
    );
  }
}
