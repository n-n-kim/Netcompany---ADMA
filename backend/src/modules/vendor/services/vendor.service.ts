import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, QueryFailedError, Repository } from 'typeorm';
import { VendorRepository } from '../repositories/vendor.repository';
import { Vendor } from '../entities/vendor.entity';
import { BudgetPlanVersion } from '../../budget-plan-version/entities/budget-plan-version.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { BudgetPlanVersionStatus } from '../../budget-plan-version/enums/budget-plan-version-status.enum';
import { VendorListQuery } from '../dtos/queries/vendor-list-query.dto';
import { CreateVendorBody, PatchVendorBody } from '../dtos/requests/vendor-requests.dto';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { isChairmanOrFc, isClubOwner } from 'src/common/utils/role';
import { isFiscalYearEnded } from 'src/common/utils/fiscal-year';

// ON DELETE RESTRICT reports restrict_violation (23001); NO ACTION reports foreign_key_violation (23503).
const PG_IN_USE_CODES = ['23001', '23503'];

/** Vendors are the plan's supplier list: they belong to a budget plan version, not to an event. */
@Injectable()
export class VendorService {
  constructor(
    private readonly vendorRepository: VendorRepository,
    @InjectRepository(BudgetPlanVersion) private readonly versionRepository: Repository<BudgetPlanVersion>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(FiscalYear) private readonly fiscalYearRepository: Repository<FiscalYear>,
  ) {}

  // ─── GET /vendors ─────────────────────────────────────────────────────────

  async findAll(query: VendorListQuery, currentUser: UserPayload): Promise<PaginationResult<Vendor>> {
    if (!query.budgetPlanVersionId && !query.ids) {
      throw new BadRequestException('budgetPlanVersionId or ids is required');
    }

    const where: FindOptionsWhere<Vendor> = {};
    if (query.ids) where.id = In(query.ids);
    if (query.lineageId) where.lineageId = In(query.lineageId);
    if (query.name !== undefined) where.name = query.name;
    if (query.phone !== undefined) where.phone = query.phone;
    if (query.email !== undefined) where.email = query.email;
    if (query.address !== undefined) where.address = query.address;
    if (query.sortOrder !== undefined) where.sortOrder = query.sortOrder;
    if (query.createdAt) where.createdAt = new Date(query.createdAt);
    if (query.updatedAt) where.updatedAt = new Date(query.updatedAt);

    // Giới hạn quyền áp sau cùng, nhưng TRƯỚC khi phân trang để total/page đúng.
    const candidateVersionIds =
      query.budgetPlanVersionId ??
      [
        ...new Set(
          (await this.vendorRepository.find({ where: { id: In(query.ids!) }, select: { budgetPlanVersionId: true } })).map(
            (v) => v.budgetPlanVersionId,
          ),
        ),
      ];
    const readable = await this.readableVersionIds(candidateVersionIds, currentUser);
    if (!readable.size) {
      return { data: [], pagination: { total: 0, page: query.page, limit: query.limit, totalPages: 0 } };
    }
    where.budgetPlanVersionId = In([...readable]);

    return this.vendorRepository.findWithPagination({
      where,
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
      page: query.page,
      limit: query.limit,
    });
  }

  // ─── GET /vendors/:id ─────────────────────────────────────────────────────

  async findOne(id: string, currentUser: UserPayload): Promise<Vendor> {
    const vendor = await this.vendorRepository.findOneBy({ id });
    if (!vendor) throw new NotFoundException('Vendor not found');
    const readable = await this.readableVersionIds([vendor.budgetPlanVersionId], currentUser);
    if (!readable.has(vendor.budgetPlanVersionId)) throw new NotFoundException('Vendor not found');
    return vendor;
  }

  // ─── POST /vendors ────────────────────────────────────────────────────────

  async create(body: CreateVendorBody, currentUser: UserPayload): Promise<Vendor> {
    await this.ensureCanWriteVersion(body.budgetPlanVersionId, currentUser);
    return this.vendorRepository.save(
      this.vendorRepository.create({
        budgetPlanVersionId: body.budgetPlanVersionId,
        name: body.name,
        phone: body.phone ?? null,
        email: body.email ?? null,
        address: body.address ?? null,
        sortOrder: body.sortOrder ?? 0,
      }),
    );
  }

  // ─── PATCH /vendors/:id ───────────────────────────────────────────────────

  async update(id: string, body: PatchVendorBody, currentUser: UserPayload): Promise<Vendor> {
    const vendor = await this.vendorRepository.findOneBy({ id });
    if (!vendor) throw new NotFoundException('Vendor not found');
    await this.ensureCanWriteVersion(vendor.budgetPlanVersionId, currentUser, 'Vendor not found');

    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (vendor as any)[key] = value;
    }
    return this.vendorRepository.save(vendor);
  }

  // ─── DELETE /vendors/:id ──────────────────────────────────────────────────

  async remove(id: string, currentUser: UserPayload): Promise<void> {
    const vendor = await this.vendorRepository.findOneBy({ id });
    if (!vendor) throw new NotFoundException('Vendor not found');
    await this.ensureCanWriteVersion(vendor.budgetPlanVersionId, currentUser, 'Vendor not found');

    try {
      await this.vendorRepository.delete({ id });
    } catch (error) {
      // FK event_item.vendor_id / annual_purchase_item.vendor_id → vendor (RESTRICT): vendor đang được dùng.
      if (error instanceof QueryFailedError && PG_IN_USE_CODES.includes((error as any).driverError?.code)) {
        throw new ConflictException('Vendor is used by a budget item and cannot be deleted');
      }
      throw error;
    }
  }

  // ─── Kiểm tra quyền (cùng quy tắc như event, đi từ version) ──────────────

  private canReadVersion(version: BudgetPlanVersion, plan: BudgetPlan, user: UserPayload): boolean {
    const isOwner = isClubOwner(user) && user.clubId === plan.clubId;
    const isReviewer = isChairmanOrFc(user) && version.status !== BudgetPlanVersionStatus.DRAFT;
    return isOwner || isReviewer;
  }

  private async readableVersionIds(versionIds: string[], user: UserPayload): Promise<Set<string>> {
    if (!versionIds.length) return new Set();
    const versions = await this.versionRepository.findBy({ id: In(versionIds) });
    const plans = await this.planRepository.findBy({
      id: In([...new Set(versions.map((v) => v.budgetPlanId))]),
    });
    const planById = new Map(plans.map((p) => [p.id, p]));
    return new Set(
      versions
        .filter((v) => {
          const plan = planById.get(v.budgetPlanId);
          return plan && this.canReadVersion(v, plan, user);
        })
        .map((v) => v.id),
    );
  }

  /** Lỗi theo thứ tự 404 → 403 → 409 (không phải DRAFT) → 409 (fiscal year đã kết thúc). */
  private async ensureCanWriteVersion(
    versionId: string,
    user: UserPayload,
    notFoundMessage = 'Budget plan version not found',
  ): Promise<void> {
    const version = await this.versionRepository.findOneBy({ id: versionId });
    const plan = version && (await this.planRepository.findOneBy({ id: version.budgetPlanId }));
    if (!version || !plan || !this.canReadVersion(version, plan, user)) {
      throw new NotFoundException(notFoundMessage);
    }
    if (!isClubOwner(user) || user.clubId !== plan.clubId) {
      throw new ForbiddenException('Only the club owner can edit this plan');
    }
    if (version.status !== BudgetPlanVersionStatus.DRAFT) {
      throw new ConflictException('This version has been submitted and can no longer be edited');
    }
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id: plan.fiscalYearId });
    if (!fiscalYear || isFiscalYearEnded(fiscalYear)) {
      throw new ConflictException('The fiscal year has ended');
    }
  }
}
