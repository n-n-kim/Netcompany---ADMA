import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { BudgetPlanRepository } from '../repositories/budget-plan.repository';
import { BudgetPlanListQueryDto } from '../dtos/queries/budget-plan-list-query.dto';
import { BudgetPlanItemResponseDto, BudgetPlanDetailResponseDto } from '../dtos/responses/budget-plan-response.dto';
import { UserRepository } from '../../user/repositories/user.repository';
import { FiscalYearRepository } from '../../fiscal-year/repositories/fiscal-year.repository';
import { RoleName } from 'src/common/enums/role-name.enum';
import { JwtPayload } from '../../auth/auth.service';
import { DataSource } from 'typeorm';

@Injectable()
export class BudgetPlanService {
  constructor(
    private readonly budgetPlanRepository: BudgetPlanRepository,
    private readonly userRepository: UserRepository,
    private readonly fiscalYearRepository: FiscalYearRepository,
    private readonly dataSource: DataSource,
  ) {}

  private async getUserClubId(user: JwtPayload): Promise<string | null> {
    const dbUser = await this.userRepository.findOne({ where: { id: user.sub } as any });
    return dbUser?.clubId || null;
  }

  private isClubOwner(user: JwtPayload): boolean {
    return user.roleName === RoleName.CLUB_OWNER;
  }

  async getBudgetPlans(
    query: BudgetPlanListQueryDto,
    user: JwtPayload,
  ): Promise<BudgetPlanItemResponseDto[]> {
    const userClubId = await this.getUserClubId(user);
    const isCO = this.isClubOwner(user);

    const qb = this.budgetPlanRepository
      .createQueryBuilder('bp')
      .leftJoinAndSelect('bp.club', 'club')
      .leftJoinAndSelect('bp.fiscalYear', 'fy');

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
      let draftVersionId: string | null = null;
      if (isCO) {
        const draftRow = await this.dataSource.query(
          `SELECT id FROM budget_plan_version WHERE budget_plan_id = $1 AND status = 'DRAFT' LIMIT 1`,
          [p.id],
        );
        draftVersionId = draftRow[0]?.id || null;
      }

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
        draftVersionId: isCO ? draftVersionId : undefined,
        createdBy: p.createdBy,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      });
    }

    return results;
  }

  async getBudgetPlanById(planId: string, user: JwtPayload): Promise<BudgetPlanDetailResponseDto> {
    const userClubId = await this.getUserClubId(user);
    const isCO = this.isClubOwner(user);

    const plan = await this.budgetPlanRepository
      .createQueryBuilder('bp')
      .leftJoinAndSelect('bp.club', 'club')
      .leftJoinAndSelect('bp.fiscalYear', 'fy')
      .where('bp.id = :id', { id: planId })
      .getOne();

    if (!plan) {
      throw new NotFoundException(`Budget plan not found`);
    }

    // Authorization check
    if (isCO && plan.clubId !== userClubId) {
      throw new NotFoundException(`Budget plan not found`);
    }

    let draftVersionId: string | null = null;
    if (isCO) {
      const draftRow = await this.dataSource.query(
        `SELECT id FROM budget_plan_version WHERE budget_plan_id = $1 AND status = 'DRAFT' LIMIT 1`,
        [plan.id],
      );
      draftVersionId = draftRow[0]?.id || null;
    }

    // Fiscal year info
    let daysRemaining: number | null = null;
    let isSubmissionOpen = false;
    if (plan.fiscalYear) {
      const now = new Date();
      if (
        plan.fiscalYear.submissionOpenDate &&
        plan.fiscalYear.submissionDeadlineDate &&
        now >= new Date(plan.fiscalYear.submissionOpenDate) &&
        now <= new Date(plan.fiscalYear.submissionDeadlineDate)
      ) {
        isSubmissionOpen = true;
      }
      if (plan.fiscalYear.submissionDeadlineDate) {
        const diffMs = new Date(plan.fiscalYear.submissionDeadlineDate).getTime() - now.getTime();
        daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      }
    }

    return {
      id: plan.id,
      clubId: plan.clubId,
      clubName: plan.club?.name,
      fiscalYearId: plan.fiscalYearId,
      fiscalYear: plan.fiscalYear?.year,
      ownerId: plan.ownerId,
      status: plan.status,
      latestSubmittedVersionId: plan.latestSubmittedVersionId,
      approvedVersionId: plan.approvedVersionId,
      draftVersionId: isCO ? draftVersionId : undefined,
      createdBy: plan.createdBy,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
      fiscalYearInfo: plan.fiscalYear
        ? {
            year: plan.fiscalYear.year,
            submissionOpenDate: plan.fiscalYear.submissionOpenDate,
            submissionDeadlineDate: plan.fiscalYear.submissionDeadlineDate,
            status: plan.fiscalYear.status,
            targetBudgetPool: plan.fiscalYear.targetBudgetPool,
            daysRemaining,
            isSubmissionOpen,
          }
        : undefined,
    };
  }
}
