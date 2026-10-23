import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, FindOptionsWhere, In, Not } from 'typeorm';
import { BudgetPlanVersionRepository } from '../repositories/budget-plan-version.repository';
import { BudgetPlanRepository } from '../../budget-plan/repositories/budget-plan.repository';
import { FiscalYearRepository } from '../../fiscal-year/repositories/fiscal-year.repository';
import { BudgetPlanVersion } from '../entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { BudgetPlanVersionStatus } from '../enums/budget-plan-version-status.enum';
import { BudgetPlanStatus } from '../../budget-plan/enums/budget-plan-status.enum';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { BudgetPlanVersionListQuery } from '../dtos/queries/budget-plan-version-list-query.dto';
import { UserPayload } from 'src/common/types/user-payload';
import { RoleName } from 'src/common/enums/role-name.enum';
import { User } from '../../user/entities/user.entity';
import { PaginationResult } from 'src/common/repository/base.repository';
import { isInClub } from 'src/common/utils/role';
import { cloneEvents, validateEventsContent } from '../../event/event-version-content';
import { cloneVendors } from '../../vendor/vendor-version-content';
import { cloneEventItems, validateEventItemsContent } from '../../event-item/event-item-version-content';

@Injectable()
export class BudgetPlanVersionService {
  constructor(
    private readonly versionRepository: BudgetPlanVersionRepository,
    private readonly planRepository: BudgetPlanRepository,
    private readonly fiscalYearRepository: FiscalYearRepository,
    private readonly dataSource: DataSource,
  ) { }

  // ─── 6.3 GET /budget-plan-versions ───────────────────────────────────────

  async findAll(
    query: BudgetPlanVersionListQuery,
    currentUser: UserPayload,
  ): Promise<PaginationResult<BudgetPlanVersion>> {
    const where: FindOptionsWhere<BudgetPlanVersion> = {};

    if (query.ids) where.id = In(query.ids);
    if (query.versionNo !== undefined) where.versionNo = query.versionNo;
    if (query.parentVersionId) where.parentVersionId = In(query.parentVersionId);
    if (query.submittedAt) where.submittedAt = new Date(query.submittedAt);
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);
    if (query.submittedBy) {
      // submitted_by không có cột scalar; lọc qua relation object
      where.submittedBy = { id: In(query.submittedBy) } as any;
    }

    if (isInClub(currentUser)) {
      // CO chỉ thấy version của plan thuộc club mình
      const ownPlans = await this.planRepository.find({
        where: { clubId: currentUser.clubId! },
        select: { id: true },
      });
      const ownPlanIds = ownPlans.map((p) => p.id);

      if (!ownPlanIds.length) {
        return { data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } };
      }

      // Giao của ownPlanIds với query.budgetPlanId nếu có
      const allowedPlanIds = query.budgetPlanId
        ? ownPlanIds.filter((id) => query.budgetPlanId!.includes(id))
        : ownPlanIds;

      if (!allowedPlanIds.length) {
        return { data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } };
      }
      where.budgetPlanId = In(allowedPlanIds);
      // CO có thể thấy cả DRAFT (không lọc status ở đây)
      if (query.status !== undefined) where.status = query.status;
    } else {
      // R: không thấy version DRAFT
      if (query.budgetPlanId) where.budgetPlanId = In(query.budgetPlanId);

      if (query.status === BudgetPlanVersionStatus.DRAFT) {
        return { data: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } };
      }
      if (query.status !== undefined) {
        where.status = query.status;
      } else {
        where.status = Not(BudgetPlanVersionStatus.DRAFT);
      }
    }

    return this.versionRepository.findWithPagination({
      where,
      order: { versionNo: 'DESC' },
    });
  }

  // ─── GET /budget-plan-versions/:id ───────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<BudgetPlanVersion> {
    const version = await this.versionRepository.findOneBy({ id });

    if (!version) {
      throw new NotFoundException('Budget plan version not found');
    }

    if (isInClub(currentUser)) {
      const plan = await this.planRepository.findOneBy({ id: version.budgetPlanId });
      if (!plan || plan.clubId !== currentUser.clubId) {
        throw new NotFoundException('Budget plan version not found');
      }
    } else {
      // R không thấy DRAFT
      if (version.status === BudgetPlanVersionStatus.DRAFT) {
        throw new NotFoundException('Budget plan version not found');
      }
    }

    return version;
  }

  // ─── 6.5 POST /budget-plan-versions (tạo bản sửa) ────────────────────────

  async createClone(
    budgetPlanId: string,
    currentUser: UserPayload,
  ): Promise<BudgetPlanVersion> {

    const plan = await this.planRepository.findOneBy({ id: budgetPlanId });
    if (!plan || plan.clubId !== currentUser.clubId) {
      throw new NotFoundException('Budget plan not found');
    }

    // 2. Kiểm tra fiscal year chưa kết thúc
    const fiscalYear = await this.fiscalYearRepository.findOneBy({
      id: plan.fiscalYearId,
    });
    if (!fiscalYear || new Date() >= fiscalYear.endedDate) {
      throw new ConflictException('Fiscal year has already ended');
    }

    // 3 & 4. Kiểm tra điều kiện nghiệp vụ
    const hasDraft = await this.versionRepository.exists({
      where: { budgetPlanId, status: BudgetPlanVersionStatus.DRAFT },
    });
    if (hasDraft) {
      throw new ConflictException('Budget plan already has a DRAFT version');
    }

    if (!plan.latestSubmittedVersionId) {
      throw new ConflictException(
        'Cannot create a revision before submitting at least once',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      // Khóa dòng budget_plan để tránh race condition
      const lockedPlan = await manager.getRepository(BudgetPlan).findOne({
        where: { id: budgetPlanId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!lockedPlan) {
        throw new NotFoundException('Budget plan not found');
      }

      // versionNo = MAX(versionNo) + 1
      const obj = await manager
        .getRepository(BudgetPlanVersion)
        .createQueryBuilder('v')
        .select('MAX(v.version_no)', 'maxNo')
        .where('v.budget_plan_id = :budgetPlanId', { budgetPlanId })
        .getRawOne<{ maxNo: string }>();

      const newVersionNo = (parseInt(obj?.maxNo ?? '0', 10) || 0) + 1;

      const newVersion = manager.getRepository(BudgetPlanVersion).create({
        budgetPlanId,
        versionNo: newVersionNo,
        status: BudgetPlanVersionStatus.DRAFT,
        parentVersionId: lockedPlan.latestSubmittedVersionId,
        submittedAt: null,
      });

      const saved = await manager.getRepository(BudgetPlanVersion).save(newVersion);

      // Gọi cloneVersionContent – placeholder, sẽ bổ sung khi có bảng nội dung
      await this.cloneVersionContent(
        lockedPlan.latestSubmittedVersionId!,
        saved.id,
        manager,
      );

      return saved;
    });
  }

  // ─── 6.6 DELETE /budget-plan-versions/:id (hủy bản sửa) ─────────────────

  async deleteClone(id: string, currentUser: UserPayload): Promise<void> {
    if (!isInClub(currentUser)) {
      throw new ForbiddenException('Only Club Owner can delete a draft revision');
    }

    const version = await this.versionRepository.findOneBy({ id });
    if (!version) {
      throw new NotFoundException('Budget plan version not found');
    }

    const plan = await this.planRepository.findOneBy({ id: version.budgetPlanId });
    if (!plan || plan.clubId !== currentUser.clubId) {
      throw new NotFoundException('Budget plan version not found');
    }

    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('Only DRAFT versions can be deleted');
    }

    // Version 1 do hệ thống tạo (không có parentVersionId) không được xóa
    if (!version.parentVersionId) {
      throw new ConflictException('Cannot delete the initial system-created version');
    }

    await this.versionRepository.delete({ id });
  }

  // ─── 6.8 POST /budget-plan-versions/:id/submission (nộp) ─────────────────

  async submit(
    id: string,
    currentUser: UserPayload,
  ): Promise<BudgetPlanVersion> {
    // 1. Kiểm tra quyền
    if (!isInClub(currentUser)) {
      throw new ForbiddenException('Only Club Owner can submit a version');
    }

    const version = await this.versionRepository.findOneBy({ id });
    if (!version) {
      throw new NotFoundException('Budget plan version not found');
    }

    const plan = await this.planRepository.findOneBy({ id: version.budgetPlanId });
    if (!plan || plan.clubId !== currentUser.clubId) {
      throw new NotFoundException('Budget plan version not found');
    }

    // 2. Phải là DRAFT
    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('Only DRAFT versions can be submitted');
    }

    // 3. Kiểm tra fiscal year và cửa sổ nộp
    const fiscalYear = await this.fiscalYearRepository.findOneBy({
      id: plan.fiscalYearId,
    });
    const now = new Date();

    if (!fiscalYear || fiscalYear.status !== FiscalYearStatus.PUBLISHED) {
      throw new ConflictException('Fiscal year is not published; submission is not allowed');
    }

    const inWindow =
      fiscalYear.submissionOpenDate <= now && now <= fiscalYear.submissionDeadlineDate;
    if (!inWindow) {
      throw new ConflictException(
        `Submission is only allowed between ${fiscalYear.submissionOpenDate.toISOString()} and ${fiscalYear.submissionDeadlineDate.toISOString()}`,
      );
    }

    // 4. Kiểm tra nội dung
    const contentErrors = await this.validateVersionContent(id);
    if (contentErrors.length > 0) {
      // `errors` giữ nguyên code + id liên quan để FE dẫn tới đúng chỗ (filter đưa vào `messages`).
      throw new UnprocessableEntityException({
        message: contentErrors[0].message,
        errors: contentErrors,
      });
    }

    return this.dataSource.transaction(async (manager) => {
      // Khóa dòng budget_plan
      const lockedPlan = await manager.getRepository(BudgetPlan).findOne({
        where: { id: plan.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lockedPlan) {
        throw new NotFoundException('Budget plan not found');
      }

      const now = new Date();

      // Cập nhật version
      await manager.getRepository(BudgetPlanVersion).update(
        { id },
        {
          status: BudgetPlanVersionStatus.SUBMITTED,
          // Ghi submitted_by qua relation object (không có cột scalar theo entity hiện tại)
          submittedBy: { id: currentUser.userId } as User,
          submittedAt: now,
        },
      );

      // Cập nhật plan
      await manager.getRepository(BudgetPlan).update(
        { id: plan.id },
        {
          status: BudgetPlanStatus.SUBMITTED,
          latestSubmittedVersionId: id,
        },
      );

      // Trả về version đã cập nhật (không load relation)
      return manager.getRepository(BudgetPlanVersion).findOneOrFail({ where: { id } });
    });
  }

  // ─── Section 5: Placeholder functions ─────────────────────────────────────

  /** Copy toàn bộ nội dung của version nguồn sang version đích. Chạy trong transaction của người gọi. */
  private async cloneVersionContent(
    sourceVersionId: string,
    targetVersionId: string,
    manager: EntityManager,
  ): Promise<void> {
    // Task 2: event → recurrence_rule, recurrence_exception, agenda_item, contributor_assignment, vendor.
    // eventIdMap / vendorIdMap dành cho task 3 khi copy event_item (đổi vendor_id, event_id)
    // và planned_occurrence_item (đổi event_item_id).
    // Vendors first: they belong to the version, and items (event / annual) point at them.
    const vendorIdMap = await cloneVendors(sourceVersionId, targetVersionId, manager);
    const { eventIdMap } = await cloneEvents(sourceVersionId, targetVersionId, manager);
    // Task 3: event_item (đổi event_id, vendor_id) → planned_occurrence_item (đổi event_item_id).
    await cloneEventItems(eventIdMap, vendorIdMap, manager);
    // TODO (task 4): annual_purchase_item.
  }

  /** Kiểm tra nội dung trước khi nộp. Trả danh sách lỗi, rỗng là hợp lệ. */
  private async validateVersionContent(
    versionId: string,
  ): Promise<{ code: string; message: string }[]> {
    const errors: { code: string; message: string }[] = [];
    errors.push(...(await validateEventsContent(versionId, this.dataSource.manager)));
    errors.push(...(await validateEventItemsContent(versionId, this.dataSource.manager)));
    // TODO (task 4): plan rỗng (không có event và không có annual item).
    return errors;
  }
}
