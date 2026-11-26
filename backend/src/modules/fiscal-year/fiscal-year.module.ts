import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { repositoryProvider } from 'src/common/repository/repository.provider';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { paginationQueryShape } from 'src/common/zod/pagination.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { isApprover } from 'src/common/utils/role';
import { currentYear, todayVn } from 'src/common/utils/fiscal-year';
import { FiscalYear } from './entities/fiscal-year.entity';
import { FiscalYearStatus } from './enums/fiscal-year-status.enum';

// ─── DTOs ───────────────────────────────────────────────────────────────────

export const fiscalYearListQuerySchema = z.object({
  ...paginationQueryShape,
  ids: uuidList.optional(),
  year: z.coerce.number().int().optional(),
  status: z.enum(FiscalYearStatus).optional(),
  targetBudgetPool: z.coerce.number().optional(),
  planningOpenDate: z.iso.date().optional(),
  planningDeadlineDate: z.iso.date().optional(),
  publishedById: uuidList.optional(),
  ...timestampFilterShape,
});
export type FiscalYearListQuery = z.infer<typeof fiscalYearListQuerySchema>;
export class FiscalYearListQueryDto extends createZodDto(fiscalYearListQuerySchema) {}

export const patchFiscalYearSchema = z.object({
  targetBudgetPool: z.number().min(0).max(1e15).optional(),
  planningOpenDate: z.iso.date().optional(),
  planningDeadlineDate: z.iso.date().optional(),
});
export type PatchFiscalYearBody = z.infer<typeof patchFiscalYearSchema>;
export class PatchFiscalYearBodyDto extends createZodDto(patchFiscalYearSchema) {}

// ─── Service ────────────────────────────────────────────────────────────────

export class FiscalYearRepository extends BaseRepository<FiscalYear> {}

/**
 * Fiscal years are created and moved to OPERATING / CLOSED by the year-rollover job (no POST here).
 * FY<N> is the budget of year N: planned during N-1 (status PLANNING after publish), operated in N.
 */
@Injectable()
export class FiscalYearService {
  constructor(private readonly fiscalYearRepository: FiscalYearRepository) {}

  findAll(query: FiscalYearListQuery): Promise<PaginationResult<FiscalYear>> {
    const where = buildWhere<FiscalYear>(query, {
      idLists: ['publishedById'],
      equals: ['year', 'status', 'targetBudgetPool', 'planningOpenDate', 'planningDeadlineDate'],
    });
    return this.fiscalYearRepository.findWithPagination({ where, order: { year: 'DESC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string): Promise<FiscalYear> {
    const fiscalYear = await this.fiscalYearRepository.findOneBy({ id });
    if (!fiscalYear) throw new NotFoundException('Fiscal year not found');
    return fiscalYear;
  }

  /** Calculation: the year being planned (next year) and the year being operated (this year). */
  async current(): Promise<{ planning: FiscalYear | null; operating: FiscalYear | null }> {
    const year = currentYear();
    const [planning, operating] = await Promise.all([
      this.fiscalYearRepository.findOneBy({ year: year + 1 }),
      this.fiscalYearRepository.findOneBy({ year }),
    ]);
    return { planning, operating };
  }

  async update(id: string, body: PatchFiscalYearBody, user: UserPayload): Promise<FiscalYear> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman can configure a fiscal year');
    const fiscalYear = await this.findOne(id);

    if (fiscalYear.status === FiscalYearStatus.PLANNING) {
      // Published: only the deadline may move, and only later.
      if (body.planningOpenDate && body.planningOpenDate !== fiscalYear.planningOpenDate) {
        throw new ConflictException('The planning window is already open');
      }
      if (body.planningDeadlineDate && body.planningDeadlineDate < fiscalYear.planningDeadlineDate) {
        throw new ConflictException('A published deadline can only be extended');
      }
    } else if (fiscalYear.status !== FiscalYearStatus.DRAFT) {
      throw new ConflictException('This fiscal year can no longer be configured');
    }

    const open = body.planningOpenDate ?? fiscalYear.planningOpenDate;
    const deadline = body.planningDeadlineDate ?? fiscalYear.planningDeadlineDate;
    if (deadline < open) throw new BadRequestException('planningDeadlineDate must be on or after planningOpenDate');
    if (deadline > `${fiscalYear.year - 1}-12-31`) {
      throw new BadRequestException(`Plans of FY${fiscalYear.year} must be submitted before ${fiscalYear.year}`);
    }

    Object.assign(fiscalYear, {
      ...(body.targetBudgetPool !== undefined && { targetBudgetPool: body.targetBudgetPool }),
      planningOpenDate: open,
      planningDeadlineDate: deadline,
    });
    return this.fiscalYearRepository.save(fiscalYear);
  }

  /** DRAFT -> PLANNING: clubs may submit. Plans already exist (created by the job). */
  async publish(id: string, user: UserPayload): Promise<FiscalYear> {
    if (!isApprover(user)) throw new ForbiddenException('Only the Chairman can publish a fiscal year');
    const fiscalYear = await this.findOne(id);
    if (fiscalYear.status !== FiscalYearStatus.DRAFT) {
      throw new ConflictException(`Fiscal year cannot be published. Current status: ${fiscalYear.status}`);
    }
    if (fiscalYear.year !== currentYear() + 1) {
      throw new ConflictException('Only next year can be published for planning');
    }
    if (fiscalYear.planningDeadlineDate < todayVn()) throw new ConflictException('The planning deadline has passed');
    if (!(fiscalYear.targetBudgetPool > 0)) throw new BadRequestException('Set the target budget pool before publishing');

    fiscalYear.status = FiscalYearStatus.PLANNING;
    fiscalYear.publishedAt = new Date();
    fiscalYear.publishedById = user.userId;
    return this.fiscalYearRepository.save(fiscalYear);
  }
}

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('fiscal-years')
export class FiscalYearController {
  constructor(private readonly fiscalYearService: FiscalYearService) {}

  @Get()
  async findAll(@Query() query: FiscalYearListQueryDto): Promise<CoreResponse> {
    const result = await this.fiscalYearService.findAll(query);
    return { message: 'Get fiscal year list successfully', data: { fiscalYears: result.data, pagination: result.pagination } };
  }

  /** Before `:id`. */
  @Get('current')
  async current(): Promise<CoreResponse> {
    return { message: 'Get current fiscal years successfully', data: await this.fiscalYearService.current() };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CoreResponse> {
    return { message: 'Get fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.findOne(id) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchFiscalYearBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.update(id, body, user) } };
  }

  @Post(':id/publish')
  async publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Publish fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.publish(id, user) } };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([FiscalYear])],
  controllers: [FiscalYearController],
  providers: [repositoryProvider(FiscalYearRepository, FiscalYear), FiscalYearService],
  exports: [FiscalYearService],
})
export class FiscalYearModule {}
