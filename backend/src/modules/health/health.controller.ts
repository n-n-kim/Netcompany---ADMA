import { Body, Controller, Get, Post } from "@nestjs/common";
import { ApiOperation, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import { Public } from "src/common/decorators/public.decorator";
import { CreateDto } from './dto/requests/create.dto';
import { HealthService, type HealthResponse } from './services/health.service';

@ApiTags("health")
@Controller("health")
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

