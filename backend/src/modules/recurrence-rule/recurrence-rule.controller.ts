import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { RecurrenceRuleService } from './services/recurrence-rule.service';
import { RecurrenceRuleListQueryDto } from './dtos/queries/recurrence-rule-list-query.dto';
import {
  CreateRecurrenceRuleBodyDto,
  PatchRecurrenceRuleBodyDto,
} from './dtos/requests/recurrence-rule-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

// Không có DELETE: event luôn cần rule.
@Controller('recurrence-rules')
export class RecurrenceRuleController {
  constructor(private readonly recurrenceRuleService: RecurrenceRuleService) {}

  @Get()
  async findAll(@Query() query: RecurrenceRuleListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.recurrenceRuleService.findAll(query, user);
    return { message: 'Get recurrence rule list successfully', data: { recurrenceRules: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateRecurrenceRuleBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const recurrenceRule = await this.recurrenceRuleService.create(body, user);
    setLocation(res, 'recurrence-rules', recurrenceRule.id);
    return { message: 'Create recurrence rule successfully', data: { recurrenceRule } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const recurrenceRule = await this.recurrenceRuleService.findOne(id, user);
    return { message: 'Get recurrence rule successfully', data: { recurrenceRule } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchRecurrenceRuleBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const recurrenceRule = await this.recurrenceRuleService.update(id, body, user);
    return { message: 'Update recurrence rule successfully', data: { recurrenceRule } };
  }
}
