import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { currentYear, todayVn } from 'src/common/utils/fiscal-year';
import { isApprover } from 'src/common/utils/role';
import { buildWhere } from 'src/common/zod/list.zod';
import { FiscalYearListQuery } from '../dto/queries/fiscal-year-list-query.dto';
import { PatchFiscalYearBody } from '../dto/requests/patch-fiscal-year-body.dto';
import { FiscalYear } from '../entities/fiscal-year.entity';
import { FiscalYearStatus } from '../enums/fiscal-year-status.enum';
import { FiscalYearRepository } from '../repositories/fiscal-year.repository';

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
