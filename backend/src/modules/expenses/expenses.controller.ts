import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("expenses")
@Controller("expenses")
export class ExpensesController {
  @Get("status")
  @ApiOperation({ summary: "Show expenses module scaffold status" })
  getStatus() {
    return { module: "expenses", status: "scaffolded" as const };
  }
}
