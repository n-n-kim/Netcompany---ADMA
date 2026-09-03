import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("reports")
@Controller("reports")
export class ReportsController {
  @Get("status")
  @ApiOperation({ summary: "Show reports module scaffold status" })
  getStatus() {
    return { module: "reports", status: "scaffolded" as const };
  }
}
