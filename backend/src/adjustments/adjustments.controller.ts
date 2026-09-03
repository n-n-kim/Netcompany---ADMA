import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("adjustments")
@Controller("adjustments")
export class AdjustmentsController {
  @Get("status")
  @ApiOperation({ summary: "Show adjustments module scaffold status" })
  getStatus() {
    return { module: "adjustments", status: "scaffolded" as const };
  }
}
