
import { ItemResponse } from "src/common/dto/response/item-response";
import { FiscalYearStatus } from "../../enums/fiscal-year-status.enum";

export class FiscalYearItemResponseDto extends ItemResponse {

  year: number;

  submissionOpenDate: Date;

  submissionDeadlineDate: Date;

  status: FiscalYearStatus;

  targetBudgetPool: number;

  startedDate: Date;

  endedDate: Date;
}

