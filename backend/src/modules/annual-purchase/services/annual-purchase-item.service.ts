import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull } from 'typeorm';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { Vendor } from '../../vendor/entities/vendor.entity';
import { canSeeVendor } from '../../vendor/services/vendor.service';
import { AnnualListQuery } from '../dto/queries/annual-list-query.dto';
import { CreateAnnualBody } from '../dto/requests/create-annual-body.dto';
import { PatchAnnualBody } from '../dto/requests/patch-annual-body.dto';
import { AnnualPurchaseItem } from '../entities/annual-purchase-item.entity';
import { AnnualPurchaseItemRepository } from '../repositories/annual-purchase-item.repository';

@Injectable()
export class AnnualPurchaseItemService {
  constructor(
    private readonly annualRepository: AnnualPurchaseItemRepository,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    private readonly access: PlanAccessService,
  ) {}

  async findAll(query: AnnualListQuery, user: UserPayload): Promise<PaginationResult<AnnualPurchaseItem>> {
    this.access.requireParentFilter(Boolean(query.budgetPlanId || query.ids), 'budgetPlanId or ids');
    const where = buildWhere<AnnualPurchaseItem>(query, {
      idLists: ['budgetPlanId', 'vendorId'],
      equals: ['code', 'name', 'description', 'unit', 'unitPrice', 'quantity', 'expectedMonth', 'approvalState'],
    });
    const planIds =
      query.budgetPlanId ??
      [...new Set((await this.annualRepository.findBy({ id: In(query.ids!) })).map((a) => a.budgetPlanId))];
    where.budgetPlanId = In(await this.access.readablePlanIds(planIds, user));
    return this.annualRepository.findWithPagination({ where, order: { createdAt: 'ASC' }, page: query.page, limit: query.limit });
  }

  async create(body: CreateAnnualBody, user: UserPayload): Promise<AnnualPurchaseItem> {
    const { plan } = await this.access.getWritablePlan(body.budgetPlanId, user);
    await this.checkVendor(plan.clubId, body.vendorId);
    return this.annualRepository.save(
      this.annualRepository.create({
        budgetPlanId: body.budgetPlanId,
        vendorId: body.vendorId ?? null,
        code: body.code ?? null,
        name: body.name,
        description: body.description ?? null,
        unit: body.unit ?? null,
        unitPrice: body.unitPrice,
        quantity: body.quantity,
        expectedMonth: body.expectedMonth ?? null,
        approvalState: ApprovalState.DRAFT,
      }),
    );
  }

  async update(id: string, body: PatchAnnualBody, user: UserPayload): Promise<AnnualPurchaseItem> {
    const row = await this.annualRepository.findOneBy({ id });
    if (!row) throw new NotFoundException('Annual purchase item not found');
    const { plan } = await this.access.getWritablePlan(row.budgetPlanId, user);
    if (body.vendorId !== undefined) await this.checkVendor(plan.clubId, body.vendorId);
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) (row as any)[key] = value;
    }
    PlanAccessService.markModified(row);
    return this.annualRepository.save(row);
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const row = await this.annualRepository.findOneBy({ id });
    if (!row) throw new NotFoundException('Annual purchase item not found');
    await this.access.getWritablePlan(row.budgetPlanId, user);
    if (row.approvalState === ApprovalState.DRAFT) await this.annualRepository.delete({ id });
    else await this.annualRepository.softDelete({ id });
  }

  /** A vendor of the plan's club or a shared one (club_id NULL). */
  private async checkVendor(clubId: string, vendorId?: string | null): Promise<void> {
    if (!vendorId) return;
    const vendor = await this.vendorRepository.findOneBy({ id: vendorId, deletedAt: IsNull() });
    if (!vendor || !canSeeVendor(vendor, clubId)) throw new UnprocessableEntityException('Vendor not found');
  }
}
