import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("budget-catalog")
@Controller("budget-catalog")
export class BudgetCatalogController {
  @Get("status")
  @ApiOperation({ summary: "Show budget catalogue module scaffold status" })
  getStatus() {
    return { module: "budget-catalog", status: "scaffolded" as const };
  }
}
