import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { FiscalYearRepository } from "../repositories/fiscal-year.repository";
import { FiscalYearListQueryDto } from "../dtos/queries/fiscal-year-list-query.dto";
import { FiscalYearUpdateDto } from "../dtos/requests/fiscal-year-update.dto";
import { FiscalYearItemResponseDto } from "../dtos/responses/fiscal-year-item-response.dto";
import { FiscalYear } from "../entities/fiscal-year.entity";
import { FiscalYearStatus } from "../enums/fiscal-year-status.enum";

@Injectable()
export class FiscalYearService {
  constructor(private readonly fiscalYearRepository: FiscalYearRepository) { }

  private mapToItemResponse(entity: FiscalYear): FiscalYearItemResponseDto {
    const response = new FiscalYearItemResponseDto();
    response.id = entity.id;
    response.createdAt = entity.createdAt;
    response.updatedAt = entity.updatedAt;
    response.title = entity.title;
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

    // Published fiscal years are locked — no edits allowed
    if (fiscalYear.status === FiscalYearStatus.PUBLISHED) {
      throw new BadRequestException('Cannot edit a fiscal year that has already been published');
    }

    // Exclude status from general update to prevent direct status manipulation
    const { status: _status, ...updateData } = dto as any;
    const updated = await this.fiscalYearRepository.updateById(id, updateData);
    return this.mapToItemResponse(updated!);
  }

  async publishFiscalYear(id: string): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    // Only INITIAL or DRAFT can be published
    if (
      fiscalYear.status !== FiscalYearStatus.INITIAL &&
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

    // submissionOpenDate must be in the future
    if (fiscalYear.submissionOpenDate <= now) {
      throw new BadRequestException('submissionOpenDate must be a future date');
    }

    // submissionDeadlineDate must be after submissionOpenDate
    if (fiscalYear.submissionDeadlineDate <= fiscalYear.submissionOpenDate) {
      throw new BadRequestException(
        'submissionDeadlineDate must be after submissionOpenDate'
      );
    }

    const updated = await this.fiscalYearRepository.updateById(id, {
      status: FiscalYearStatus.PUBLISHED,
    } as any);
    return this.mapToItemResponse(updated!);
  }

  async saveDraftFiscalYear(id: string, dto: FiscalYearUpdateDto): Promise<FiscalYearItemResponseDto> {
    const fiscalYear = await this.fiscalYearRepository.findOne({ where: { id } as any });
    if (!fiscalYear) {
      throw new NotFoundException(`Fiscal year with id ${id} not found`);
    }

    // Only INITIAL or DRAFT records can be saved as draft
    if (
      fiscalYear.status !== FiscalYearStatus.INITIAL &&
      fiscalYear.status !== FiscalYearStatus.DRAFT
    ) {
      throw new BadRequestException(
        `Cannot save draft. Fiscal year is already in status: ${fiscalYear.status}`
      );
    }

    const updated = await this.fiscalYearRepository.updateById(id, {
      ...dto,
      status: FiscalYearStatus.DRAFT,
    } as any);
    return this.mapToItemResponse(updated!);
  }
}
