import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("iam")
@Controller("iam")
export class IamController {
  @Get("status")
  @ApiOperation({ summary: "Show IAM module scaffold status" })
  getStatus() {
    return { module: "iam", status: "scaffolded" as const };
  }
}
