import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("budget-plans")
@Controller("budget-plans")
export class BudgetPlansController {
  @Get("status")
  @ApiOperation({ summary: "Show budget plans module scaffold status" })
  getStatus() {
    return { module: "budget-plans", status: "scaffolded" as const };
  }
}
