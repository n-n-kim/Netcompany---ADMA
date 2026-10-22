import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, Not } from 'typeorm';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { Club } from '../../club/entities/club.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { ClubStatus } from '../../club/enums/club-status.enum';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';

export interface ProvisionScope {
  fiscalYearIds?: string[];
  clubIds?: string[];
}

export interface ProvisionResult {
  createdPlanIds: string[];
}

@Injectable()
export class BudgetPlanProvisioningService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Tạo budget_plan + budget_plan_version (versionNo = 1, DRAFT) cho mọi cặp
   * (club active × fiscal year chưa kết thúc) trong phạm vi truyền vào.
   * Phạm vi rỗng = tất cả. Gọi lại nhiều lần không sinh trùng.
   *
   * Chạy trong transaction của `manager` nếu được truyền vào, không thì tự mở.
   */
  async provision(
    scope: ProvisionScope,
    manager?: EntityManager,
  ): Promise<ProvisionResult> {
    if (manager) {
      return this.doProvision(scope, manager);
    }
    return this.dataSource.transaction((m) => this.doProvision(scope, m));
  }

  private async doProvision(
    scope: ProvisionScope,
    manager: EntityManager,
  ): Promise<ProvisionResult> {
    const now = new Date();

    // 1. Lấy các club ACTIVE trong phạm vi
    const clubWhere: any = { status: ClubStatus.ACTIVE };
    if (scope.clubIds?.length) {
      clubWhere.id = scope.clubIds.length === 1 ? scope.clubIds[0] : scope.clubIds;
    }
    const clubs = await manager.getRepository(Club).find({ where: clubWhere, select: { id: true } });

    if (!clubs.length) {
      return { createdPlanIds: [] };
    }

    // 2. Lấy fiscal year chưa kết thúc (endedDate > now) và status != PUBLISHED không cần thiết,
    //    "chưa kết thúc" dựa vào endedDate vì FiscalYearStatus chỉ có DRAFT/PUBLISHED.
    const fyWhere: any = {};
    if (scope.fiscalYearIds?.length) {
      fyWhere.id = scope.fiscalYearIds.length === 1
        ? scope.fiscalYearIds[0]
        : scope.fiscalYearIds;
    }
    const allFiscalYears = await manager.getRepository(FiscalYear).find({
      where: fyWhere,
      select: { id: true, endedDate: true },
    });
    const fiscalYears = allFiscalYears.filter((fy) => fy.endedDate > now);

    if (!fiscalYears.length) {
      return { createdPlanIds: [] };
    }

    const clubIds = clubs.map((c) => c.id);
    const fiscalYearIds = fiscalYears.map((fy) => fy.id);

    // 3. Insert budget_plan, bỏ qua cặp đã tồn tại (UNIQUE club_id + fiscal_year_id).
    //    Dùng QueryBuilder với orIgnore().returning('id') vì TypeORM Repository.insert() không
    //    hỗ trợ ON CONFLICT DO NOTHING RETURNING với kết quả chỉ gồm các dòng mới tạo.
    const planRows: Array<{ clubId: string; fiscalYearId: string }> = [];
    for (const clubId of clubIds) {
      for (const fiscalYearId of fiscalYearIds) {
        planRows.push({ clubId, fiscalYearId });
      }
    }

    if (!planRows.length) {
      return { createdPlanIds: [] };
    }

    const insertedPlanResult = await manager
      .getRepository(BudgetPlan)
      .createQueryBuilder()
      .insert()
      .into(BudgetPlan)
      .values(
        planRows.map((r) => ({
          clubId: r.clubId,
          fiscalYearId: r.fiscalYearId,
          status: BudgetPlanStatus.DRAFT,
          latestSubmittedVersionId: null,
        })),
      )
      .orIgnore()
      .returning('id')
      .execute();

    const createdPlanIds: string[] = insertedPlanResult.raw.map(
      (row: { id: string }) => row.id,
    );

    if (!createdPlanIds.length) {
      return { createdPlanIds: [] };
    }

    // 4. Với các plan vừa tạo: insert budget_plan_version (versionNo = 1, DRAFT).
    //    Dùng QueryBuilder tương tự vì cần insert nhiều dòng hiệu quả.
    await manager
      .getRepository(BudgetPlanVersion)
      .createQueryBuilder()
      .insert()
      .into(BudgetPlanVersion)
      .values(
        createdPlanIds.map((planId) => ({
          budgetPlanId: planId,
          versionNo: 1,
          status: BudgetPlanVersionStatus.DRAFT,
          parentVersionId: null,
          submittedAt: null,
        })),
      )
      .execute();

    return { createdPlanIds };
  }
}
