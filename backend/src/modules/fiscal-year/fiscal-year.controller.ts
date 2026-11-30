import { Controller, Get, Query, Param, ParseUUIDPipe, Patch, Body, Post } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { FiscalYearListQueryDto } from './dto/queries/fiscal-year-list-query.dto';
import { PatchFiscalYearBodyDto } from './dto/requests/patch-fiscal-year-body.dto';
import { FiscalYearService } from './services/fiscal-year.service';
import { FiscalYearAllocationService } from './services/fiscal-year-allocation.service';
import { AllocationQueryDto } from './dto/queries/allocation-query.dto';

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('fiscal-years')
export class FiscalYearController {
  constructor(
    private readonly fiscalYearService: FiscalYearService,
    private readonly allocationService: FiscalYearAllocationService,
  ) {}

  @Get()
  async findAll(@Query() query: FiscalYearListQueryDto): Promise<CoreResponse> {
    const result = await this.fiscalYearService.findAll(query);
    return { message: 'Get fiscal year list successfully', data: { fiscalYears: result.data, pagination: result.pagination } };
  }

  /** Before `:id`. */
  @Get('current')
  async current(): Promise<CoreResponse> {
    return { message: 'Get current fiscal years successfully', data: await this.fiscalYearService.current() };
  }

  /** Calculation: budget handed out by the year (approved plans, adjustments, ad-hoc requests), paged. */
  @Get(':id/allocation')
  async allocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AllocationQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Get budget allocation successfully', data: { allocation: await this.allocationService.allocation(id, query, user) } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<CoreResponse> {
    return { message: 'Get fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.findOne(id) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchFiscalYearBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.update(id, body, user) } };
  }

  @Post(':id/publish')
  async publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Publish fiscal year successfully', data: { fiscalYear: await this.fiscalYearService.publish(id, user) } };
  }
}
