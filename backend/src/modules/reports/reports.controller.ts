import {
  Controller,
  Get,
  Req,
  Res,
  StreamableFile,
  UnauthorizedException,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { ReportQueryDto } from './dtos/report-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('financial/export')
  @ApiOperation({ summary: 'Export the filtered financial report as CSV' })
  async exportFinancialReport(
    @Req() request: Request,
    @Query() query: ReportQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const result = await this.reportsService.exportFinancialReport(this.actorId(request), query);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
    return new StreamableFile(Buffer.from(result.csv, 'utf8'));
  }

  @Get('financial')
  @ApiOperation({ summary: 'Get actual spending and end-of-year budget forecast' })
  async getFinancialReport(
    @Req() request: Request,
    @Query() query: ReportQueryDto,
  ): Promise<CoreResponse> {
    const report = await this.reportsService.getFinancialReport(this.actorId(request), query);
    return { message: 'Get financial report successfully', data: { report } };
  }

  private actorId(request: Request) {
    const actorId = (request as Request & { user?: { sub?: string } }).user?.sub;
    if (!actorId) throw new UnauthorizedException('Authenticated user not found');
    return actorId;
  }
}

