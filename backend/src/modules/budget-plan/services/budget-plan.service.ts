import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { BudgetPlanRepository } from '../repositories/budget-plan.repository';
import { BudgetPlanListQueryDto } from '../dtos/queries/budget-plan-list-query.dto';
import { BudgetPlanItemResponseDto, BudgetPlanDetailResponseDto } from '../dtos/responses/budget-plan-response.dto';
import { UserRepository } from '../../user/repositories/user.repository';
import { FiscalYearRepository } from '../../fiscal-year/repositories/fiscal-year.repository';
import { RoleName } from 'src/common/enums/role-name.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { DataSource } from 'typeorm';
import { BudgetPlanVersion } from 'src/modules/budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../entities/budget-plan.entity';

@Injectable()
export class BudgetPlanService {
  constructor(
    private readonly budgetPlanRepository: BudgetPlanRepository,
    private readonly userRepository: UserRepository,
    private readonly fiscalYearRepository: FiscalYearRepository,
    private readonly dataSource: DataSource,
  ) {}

  async getBudgetPlans(
    query: BudgetPlanListQueryDto,
    user: UserPayload,
  ): Promise<any[]> {

    const qb = this.budgetPlanRepository.findWithPagination({

    });

    if (isCO) {
      if (!userClubId) {
        return [];
      }
      qb.andWhere('bp.club_id = :clubId', { clubId: userClubId });
    } else if (query.clubId) {
      qb.andWhere('bp.club_id = :clubId', { clubId: query.clubId });
    }

    if (query.fiscalYearId) {
      qb.andWhere('bp.fiscal_year_id = :fyId', { fyId: query.fiscalYearId });
    }

    if (query.status) {
      qb.andWhere('bp.status = :status', { status: query.status });
    }

    qb.orderBy('fy.year', 'DESC').addOrderBy('club.name', 'ASC');

    const plans = await qb.getMany();

    // Map plans and fetch draftVersionId for Club Owner
    const results: BudgetPlanItemResponseDto[] = [];
    for (const p of plans) {
      const draftRow = await this.dataSource.query(
        `SELECT id FROM budget_plan_version WHERE budget_plan_id = $1 AND status = 'DRAFT' LIMIT 1`,
        [p.id],
      );
      const draftVersionId = draftRow[0]?.id || null;

      results.push({
        id: p.id,
        clubId: p.clubId,
        clubName: p.club?.name,
        fiscalYearId: p.fiscalYearId,
        fiscalYear: p.fiscalYear?.year,
        ownerId: p.ownerId,
        status: p.status,
        latestSubmittedVersionId: p.latestSubmittedVersionId,
        approvedVersionId: p.approvedVersionId,
        draftVersionId: draftVersionId || undefined,
        createdBy: p.createdBy,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      });
    }

    return results;
  }

  async getBudgetPlanById(planId: string, user: UserPayload): Promise<BudgetPlan> {

    const plan = await this.budgetPlanRepository.findOneBy({
      id: planId
    })

    if (!plan) {
      throw new NotFoundException(`Budget plan not found`);
    }

    return plan
  }
}


