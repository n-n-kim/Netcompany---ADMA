import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("configuration")
@Controller("configuration")
export class ConfigurationController {
  @Get("status")
  @ApiOperation({ summary: "Show configuration module scaffold status" })
  getStatus() {
    return { module: "configuration", status: "scaffolded" as const };
  }
}
