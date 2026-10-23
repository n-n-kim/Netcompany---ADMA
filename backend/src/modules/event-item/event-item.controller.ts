import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { EventItemService } from './services/event-item.service';
import { EventBudgetSummaryService } from './services/event-budget-summary.service';
import { EventItemListQueryDto } from './dtos/queries/event-item-list-query.dto';
import { CreateEventItemBodyDto, PatchEventItemBodyDto } from './dtos/requests/event-item-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller()
export class EventItemController {
  constructor(
    private readonly eventItemService: EventItemService,
    private readonly summaryService: EventBudgetSummaryService,
  ) {}

  @Get('event-items')
  async findAll(@Query() query: EventItemListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.eventItemService.findAll(query, user);
    return {
      message: 'Get event item list successfully',
      data: { eventItems: result.data, pagination: result.pagination },
    };
  }

  @Post('event-items')
  async create(
    @Body() body: CreateEventItemBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const eventItem = await this.eventItemService.create(body, user);
    setLocation(res, 'event-items', eventItem.id);
    return { message: 'Create event item successfully', data: { eventItem } };
  }

  @Get('event-items/:id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const eventItem = await this.eventItemService.findOne(id, user);
    return { message: 'Get event item successfully', data: { eventItem } };
  }

  @Patch('event-items/:id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchEventItemBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const eventItem = await this.eventItemService.update(id, body, user);
    return { message: 'Update event item successfully', data: { eventItem } };
  }

  @Delete('event-items/:id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.eventItemService.remove(id, user);
  }

  /** Tính toán, không phải list của resource. */
  @Get('events/:id/budget-summary')
  async getBudgetSummary(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const budgetSummary = await this.summaryService.getSummary(id, user);
    return { message: 'Get event budget summary successfully', data: { budgetSummary } };
  }
}
