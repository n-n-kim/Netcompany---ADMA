
import { ItemResponse } from "src/common/dto/response/item-response";
import { FiscalYearStatus } from "../../enums/fiscal-year-status.enum";
export class FiscalYearItemResponseDto extends ItemResponse{
  title: string;

  year: number

  submissionOpenDate: Date;

  submissionDeadlineDate: Date;

  submissionDate: Date;

  status: FiscalYearStatus;

  targetBudgetPool: number

  startedDate: Date

  endedDate: Date
}
