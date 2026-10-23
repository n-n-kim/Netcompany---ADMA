import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef, Optional } from "@nestjs/common";
import { FiscalYearRepository } from "../repositories/fiscal-year.repository";
import { FiscalYearListQueryDto } from "../dtos/queries/fiscal-year-list-query.dto";
import { FiscalYearUpdateDto } from "../dtos/requests/fiscal-year-update.dto";
import { FiscalYearItemResponseDto } from "../dtos/responses/fiscal-year-item-response.dto";
import { FiscalYear } from "../entities/fiscal-year.entity";
import { FiscalYearStatus } from "../enums/fiscal-year-status.enum";
import { BudgetPlanProvisioningService } from "../../budget-plan/services/budget-plan-provisioning.service";

@Injectable()
export class FiscalYearService {
  constructor(
    private readonly fiscalYearRepository: FiscalYearRepository,
    // BudgetPlanModule and FiscalYearModule import each other, hence forwardRef.
    @Inject(forwardRef(() => BudgetPlanProvisioningService))
    private readonly provisioningService: BudgetPlanProvisioningService,
  ) { }


  async getFiscalYearList(query: FiscalYearListQueryDto) {
    const limit = query.limit ?? 10;
    const fiscalYearList = await this.fiscalYearRepository.getListWithLazyLoad(query);

    return {
      fiscalYearList: fiscalYearList,
      lazyPagination: {
        hasNext: fiscalYearList.length === limit,
        lastItem:
          fiscalYearList.length !== 0
            ? fiscalYearList[fiscalYearList.length - 1].year
            : null,
      },
    };
  }

  async getFiscalYearById(id: string): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }
    return fiscalYear;
  }

  async updateFiscalYear(id: string, dto: FiscalYearUpdateDto): Promise<FiscalYear> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (now >= fiscalYear.startedDate) {
      throw new BadRequestException('Cannot edit because the fiscal year has already started');
    }

    const { status: _status, ...updateData } = dto as any;

    if (fiscalYear.status === FiscalYearStatus.PUBLISHED) {
      
      if (updateData.submissionOpenDate && new Date(updateData.submissionOpenDate).getTime() !== fiscalYear.submissionOpenDate.getTime()) {
        if (fiscalYear.submissionOpenDate < now) {
          throw new BadRequestException('Cannot change open date because the submission phase has already started');
        }
      }

      const newOpenDate = updateData.submissionOpenDate ? new Date(updateData.submissionOpenDate) : fiscalYear.submissionOpenDate;
      const newDeadline = updateData.submissionDeadlineDate ? new Date(updateData.submissionDeadlineDate) : fiscalYear.submissionDeadlineDate;
      
      if (newDeadline <= newOpenDate) {
        throw new BadRequestException('submissionDeadlineDate must be after submissionOpenDate');
      }
      
      if (newDeadline > fiscalYear.startedDate) {
        throw new BadRequestException('submissionDeadlineDate cannot be after the fiscal year startedDate');
      }
    } else if(fiscalYear.status === FiscalYearStatus.DRAFT){
      if (updateData.submissionOpenDate && updateData.submissionDeadlineDate) {
        if (new Date(updateData.submissionDeadlineDate) <= new Date(updateData.submissionOpenDate)) {
          throw new BadRequestException('submissionDeadlineDate must be after submissionOpenDate');
        }
      }
      if (updateData.submissionDeadlineDate && new Date(updateData.submissionDeadlineDate) > fiscalYear.startedDate) {
        throw new BadRequestException('submissionDeadlineDate cannot be after the fiscal year startedDate');
      }
    }

    const updated = await this.fiscalYearRepository.updateById(id, updateData);
    return updated!;
  }

  async publishFiscalYear(id: string): Promise<FiscalYear> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    if (
      fiscalYear.status !== FiscalYearStatus.DRAFT
    ) {
      throw new BadRequestException(
        `Fiscal year cannot be published. Current status: ${fiscalYear.status}`
      );
    }

    if (!fiscalYear.submissionOpenDate) {
      throw new BadRequestException('submissionOpenDate is required before publishing');
    }
    if (!fiscalYear.submissionDeadlineDate) {
      throw new BadRequestException('submissionDeadlineDate is required before publishing');
    }

    if (fiscalYear.targetBudgetPool === null || fiscalYear.targetBudgetPool === undefined) {
      throw new BadRequestException('targetBudgetPool is required before publishing');
    }

    const now = new Date();

    if (now >= fiscalYear.startedDate) {
      throw new BadRequestException('Cannot publish because the fiscal year has already started');
    }

    if (fiscalYear.submissionOpenDate <= now) {
      throw new BadRequestException('submissionOpenDate must be a future date');
    }

    // submissionDeadlineDate must be after submissionOpenDate
    if (fiscalYear.submissionDeadlineDate <= fiscalYear.submissionOpenDate) {
      throw new BadRequestException('submissionDeadlineDate must be after submissionOpenDate');
    }

    if (fiscalYear.submissionDeadlineDate > fiscalYear.startedDate) {
      throw new BadRequestException('submissionDeadlineDate cannot be after the fiscal year startedDate');
    }

    // Publishing opens the year for planning: every active club gets its budget plan + draft version,
    // in the same transaction as the status change.
    await this.fiscalYearRepository.manager.transaction(async (manager) => {
      await manager.getRepository(FiscalYear).update({ id }, { status: FiscalYearStatus.PUBLISHED });
      await this.provisioningService.provision({ fiscalYearIds: [id] }, manager);
    });
    return (await this.fiscalYearRepository.findOneBy({ id }))!;
  }
}

