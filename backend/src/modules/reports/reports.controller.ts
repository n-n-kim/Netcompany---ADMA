import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { BypassResponseInterceptor } from 'src/common/decorators/bypass-response-interceptor.decorator';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Permissions } from 'src/common/decorators/permissions.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Permission } from 'src/common/permissions/permission.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { ReportQueryDto } from './dto/queries/report-query.dto';
import { ReportSnapshotListDto } from './dto/queries/report-snapshot-list.dto';
import { GenerateReportDto } from './dto/requests/generate-report.dto';
import { ReportsService } from './services/reports.service';
import { pageBreakdowns } from './services/report-paging';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  @Permissions(Permission.REPORT_VIEW)
  async dashboard(@Query() query: ReportQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Get reporting dashboard successfully',
      data: { report: pageBreakdowns(await this.reportsService.dashboard(query, user), query) },
    };
  }

  @Get('export')
  @Permissions(Permission.REPORT_EXPORT)
  @BypassResponseInterceptor()
  async export(
    @Query() query: ReportQueryDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const file = await this.reportsService.exportCsv(query, user);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return file.content;
  }
}
@Controller('report-snapshots')
export class ReportSnapshotsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  @Permissions(Permission.REPORT_VIEW)
  async list(@Query() query: ReportSnapshotListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Get generated reports successfully',
      data: { reports: await this.reportsService.listSnapshots(query, user) },
    };
  }

  @Post()
  @Permissions(Permission.REPORT_GENERATE)
  async generate(@Body() body: GenerateReportDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Generate report successfully',
      data: { report: await this.reportsService.generate(body, user) },
    };
  }
}
