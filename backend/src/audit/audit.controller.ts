import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("audit")
@Controller("audit")
export class AuditController {
  @Get("status")
  @ApiOperation({ summary: "Show audit module scaffold status" })
  getStatus() {
    return { module: "audit", status: "scaffolded" as const };
  }
}
