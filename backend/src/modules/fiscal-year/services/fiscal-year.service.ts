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
    @Optional()
    @Inject(forwardRef(() => BudgetPlanProvisioningService))
    private readonly provisioningService?: BudgetPlanProvisioningService,
  ) { }


  private mapToItemResponse(entity: FiscalYear): FiscalYearItemResponseDto {
    const response = new FiscalYearItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;

    response.year = entity.year;
    response.submissionOpenDate = entity.submissionOpenDate;
    response.submissionDeadlineDate = entity.submissionDeadlineDate;
    response.status = entity.status;
    response.targetBudgetPool = entity.targetBudgetPool;
    response.startedDate = entity.startedDate;
    response.endedDate = entity.endedDate;
    return response;
  }

  async getFiscalYearList(query: FiscalYearListQueryDto) {
    const limit = query.limit ?? 10;
    const fiscalYears = await this.fiscalYearRepository.getListWithLazyLoad(query);

    return {
      fiscalYearList: fiscalYears.map(item => this.mapToItemResponse(item)),
      lazyPagination: {
        hasNext: fiscalYears.length === limit,
        lastItem:
          fiscalYears.length !== 0
            ? fiscalYears[fiscalYears.length - 1].year
            : null,
      },
    };
  }

  async getFiscalYearById(id: string): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }
    return this.mapToItemResponse(fiscalYear);
  }

  async updateFiscalYear(id: string, dto: FiscalYearUpdateDto): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    const now = new Date();

    if (now >= fiscalYear.startedDate) {
      throw new BadRequestException('Cannot edit because the fiscal year has already started');
    }

    const { status: _status, ...updateData } = dto as any;

    if (fiscalYear.status === FiscalYearStatus.PUBLISHED) {
      if (updateData.submissionOpenDate && new Date(updateData.submissionOpenDate).getTime() !== fiscalYear.submissionOpenDate.getTime()) {
        if (fiscalYear.submissionOpenDate <= now) {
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
    } else {
      // if (updateData.submissionOpenDate && new Date(updateData.submissionOpenDate) <= now) {
      //   throw new BadRequestException('submissionOpenDate must be a future date');
      // }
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
    return this.mapToItemResponse(updated!);
  }

  async publishFiscalYear(id: string): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    // Only DRAFT can be published
    if (
      fiscalYear.status !== FiscalYearStatus.DRAFT
    ) {
      throw new BadRequestException(
        `Fiscal year cannot be published. Current status: ${fiscalYear.status}`
      );
    }

    // These fields must not be null before publishing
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

    // submissionOpenDate must be in the future (temporarily disabled)
    // if (fiscalYear.submissionOpenDate <= now) {
    //   throw new BadRequestException('submissionOpenDate must be a future date');
    // }

    // submissionDeadlineDate must be after submissionOpenDate
    if (fiscalYear.submissionDeadlineDate <= fiscalYear.submissionOpenDate) {
      throw new BadRequestException('submissionDeadlineDate must be after submissionOpenDate');
    }

    if (fiscalYear.submissionDeadlineDate > fiscalYear.startedDate) {
      throw new BadRequestException('submissionDeadlineDate cannot be after the fiscal year startedDate');
    }

    const updated = await this.fiscalYearRepository.updateById(id, {
      status: FiscalYearStatus.PUBLISHED,
    } as any);

    if (this.provisioningService) {
      try {
        await this.provisioningService.provision({ fiscalYearIds: [id] }, '00000000-0000-0000-0000-000000000000');
      } catch (err) {
        console.error('Provisioning error after publishing fiscal year:', err);
      }
    }

    return this.mapToItemResponse(updated!);
  }


  async saveDraftFiscalYear(id: string, dto: FiscalYearUpdateDto): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    // Only DRAFT records can be saved as draft
    if (
      fiscalYear.status !== FiscalYearStatus.DRAFT
    ) {
      throw new BadRequestException(
        `Cannot save draft. Fiscal year is already in status: ${fiscalYear.status}`
      );
    }

    const now = new Date();
    if (now >= fiscalYear.startedDate) {
      throw new BadRequestException('Cannot edit because the fiscal year has already started');
    }

    // if (dto.submissionOpenDate && new Date(dto.submissionOpenDate) <= now) {
    //   throw new BadRequestException('submissionOpenDate must be a future date');
    // }

    if (dto.submissionOpenDate && dto.submissionDeadlineDate) {
      if (new Date(dto.submissionDeadlineDate) <= new Date(dto.submissionOpenDate)) {
        throw new BadRequestException('submissionDeadlineDate must be after submissionOpenDate');
      }
    }

    if (dto.submissionDeadlineDate && new Date(dto.submissionDeadlineDate) > fiscalYear.startedDate) {
      throw new BadRequestException('submissionDeadlineDate cannot be after the fiscal year startedDate');
    }

    const updated = await this.fiscalYearRepository.updateById(id, {
      ...dto,
      status: FiscalYearStatus.DRAFT,
    } as any);
    return this.mapToItemResponse(updated!);
  }
}
