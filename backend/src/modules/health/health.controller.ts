import { Body, Controller, Get, Post } from "@nestjs/common";
import { ApiOperation, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import { HealthService, type HealthResponse } from "./health.service";
import { CreateDto } from "./dto/request/create";
import { Public } from "../../common/decorators/public.decorator";

@ApiTags("health")
@Controller("health")
@Public()
export class HealthController {
  constructor(private readonly healthService: HealthService) { }

  @Get()
  @ApiOperation({ summary: "Check API process liveness" })
  getLiveness(): HealthResponse {
    return this.healthService.getLiveness();
  }

  @Get("ready")
  @ApiOperation({ summary: "Check API and database readiness" })
  @ApiServiceUnavailableResponse({ description: "The database is unavailable" })
  getReadiness(): Promise<HealthResponse> {
    return this.healthService.getReadiness();
  }

  @Post()
  @Public()
  createTest(@Body() body: CreateDto) {
    console.log(body);
    return {
      message: "Success"
    }
  }
}
