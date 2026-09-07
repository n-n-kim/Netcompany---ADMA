import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "../../common/decorators/public.decorator";

@ApiTags("expenses")
@Controller("expenses")
export class ExpensesController {
  @Get("status")
  @Public()
  @ApiOperation({ summary: "Show expenses module scaffold status" })
  getStatus() {
    return { module: "expenses", status: "scaffolded" as const };
  }
}
