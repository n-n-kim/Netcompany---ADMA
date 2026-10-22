import { Injectable, NotFoundException } from '@nestjs/common';
import { In } from 'typeorm';
import { BudgetPlanRepository } from '../repositories/budget-plan.repository';
import { BudgetPlan } from '../entities/budget-plan.entity';
import { BudgetPlanListQuery } from '../dtos/queries/budget-plan-list-query.dto';
import { UserPayload } from 'src/common/types/user-payload';
import { FindOptionsWhere } from 'typeorm';
import { isInClub } from 'src/common/utils/role';
import { PaginationResult } from 'src/common/repository/base.repository';

@Injectable()
export class BudgetPlanService {
  constructor(private readonly budgetPlanRepository: BudgetPlanRepository) { }

  // ─── GET /budget-plans ───────────────────────────────────────────────────

  async findAll(
    query: BudgetPlanListQuery,
    currentUser: UserPayload,
  ): Promise<PaginationResult<BudgetPlan>> {
    const where: FindOptionsWhere<BudgetPlan> = {};

    if (query.ids) where.id = In(query.ids);
    if (query.fiscalYearId) where.fiscalYearId = In(query.fiscalYearId);
    if (query.status !== undefined) where.status = query.status;
    if (query.latestSubmittedVersionId)
      where.latestSubmittedVersionId = In(query.latestSubmittedVersionId);
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền — áp sau cùng (luôn thắng mọi filter từ query)
    if (isInClub(currentUser)) {
      // CO chỉ thấy plan của club mình; ghi đè clubId dù query có gửi gì
      where.clubId = currentUser.clubId!;
    } else {
      // R: không giới hạn; nhưng nếu query gửi clubId thì áp
      if (query.clubId) where.clubId = In(query.clubId);
    }
    return await this.budgetPlanRepository.findWithPagination({ where });
  }

  // ─── GET /budget-plans/:id ───────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<BudgetPlan> {
    const plan = await this.budgetPlanRepository.findOneBy({ id });

    if (!plan) {
      throw new NotFoundException('Budget plan not found');
    }

    if (isInClub(currentUser)) {
      if (plan.clubId !== currentUser.clubId) {
        throw new NotFoundException('Cannot view budget plan of other club');
      }
    }

    return plan;
  }
}
