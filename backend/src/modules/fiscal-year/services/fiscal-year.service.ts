import { Injectable } from "@nestjs/common";
import { FiscalYearRepository } from "../repositories/fiscal-year.repository";
import { FiscalYearListQueryDto } from "../dtos/queries/fiscal-year-list-query.dto";
import { FiscalYearItemResponseDto } from "../dtos/responses/fiscal-year-item-response.dto";
import { FiscalYear } from "../entities/fiscal-year.entity";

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
    response.submissionDate = entity.submissionDate;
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
}
