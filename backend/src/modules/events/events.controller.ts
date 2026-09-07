import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("events")
@Controller("events")
export class EventsController {
  @Get("status")
  @ApiOperation({ summary: "Show events module scaffold status" })
  getStatus() {
    return { module: "events", status: "scaffolded" as const };
  }
}
