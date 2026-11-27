import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { In, IsNull, Repository } from 'typeorm';
import { z } from 'zod';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { PlanAccessService } from 'src/common/access/plan-access.service';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { ApprovalState } from 'src/common/enums/approval-state.enum';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { AnnualPurchaseItem } from './entities/annual-purchase-item.entity';
import { Vendor } from '../vendor/entities/vendor.entity';
import { canSeeVendor } from '../vendor/vendor.service';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const annualListQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce.number().int().min(1).max(200).default(200),
  ids: uuidList.optional(),
  budgetPlanId: uuidList.optional(),
  vendorId: uuidList.optional(),
  code: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  unit: z.string().optional(),
  unitPrice: z.coerce.number().optional(),
  quantity: z.coerce.number().optional(),
  expectedMonth: z.coerce.number().int().optional(),
  approvalState: z.enum(ApprovalState).optional(),
  ...timestampFilterShape,
});
export type AnnualListQuery = z.infer<typeof annualListQuerySchema>;
export class AnnualListQueryDto extends createZodDto(annualListQuerySchema) {}

const annualFields = {
  vendorId: z.uuid().nullish(),
  code: z.string().trim().max(30).nullish(),
  name: z.string().trim().min(1).max(200),
  description: z.string().nullish(),
  unit: z.string().trim().max(30).nullish(),
  unitPrice: z.number().min(0).max(1e15),
  quantity: z.number().positive().max(1e9),
  expectedMonth: z.number().int().min(1).max(12).nullish(),
};

export const createAnnualSchema = z.object({ budgetPlanId: z.uuid(), ...annualFields });
export type CreateAnnualBody = z.infer<typeof createAnnualSchema>;
export class CreateAnnualBodyDto extends createZodDto(createAnnualSchema) {}

export const patchAnnualSchema = z.object(annualFields).partial();
export type PatchAnnualBody = z.infer<typeof patchAnnualSchema>;
export class PatchAnnualBodyDto extends createZodDto(patchAnnualSchema) {}

// ─── Service ────────────────────────────────────────────────────────────────

export class AnnualPurchaseItemRepository extends BaseRepository<AnnualPurchaseItem> {}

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

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('annual-purchase-items')
export class AnnualPurchaseItemController {
  constructor(private readonly annualService: AnnualPurchaseItemService) {}

  @Get()
  async findAll(@Query() query: AnnualListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.annualService.findAll(query, user);
    return {
      message: 'Get annual purchase item list successfully',
      data: { annualPurchaseItems: result.data, pagination: result.pagination },
    };
  }

  @Post()
  async create(@Body() body: CreateAnnualBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Create annual purchase item successfully',
      data: { annualPurchaseItem: await this.annualService.create(body, user) },
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchAnnualBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update annual purchase item successfully',
      data: { annualPurchaseItem: await this.annualService.update(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.annualService.remove(id, user);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([AnnualPurchaseItem, Vendor])],
  controllers: [AnnualPurchaseItemController],
  providers: [repositoryProvider(AnnualPurchaseItemRepository, AnnualPurchaseItem), AnnualPurchaseItemService],
})
export class AnnualPurchaseItemModule {}
