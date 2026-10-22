import { Controller, Get, Put, Param, Body, Req } from '@nestjs/common';
import { Request } from 'express';
import { EventItemService } from './services/event-item.service';
import { PutEventItemsDto } from './dtos/requests/put-event-items.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('events/:eventId')
export class EventItemController {
  constructor(private readonly eventItemService: EventItemService) {}

  @Get('items')
  async getEventItems(
    @Param('eventId') eventId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventItemService.getEventItems(eventId, user);
    return {
      message: 'Get event items successfully',
      data,
    };
  }

  @Put('items')
  async updateEventItems(
    @Param('eventId') eventId: string,
    @Body() dto: PutEventItemsDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventItemService.updateEventItems(eventId, dto, user);
    return {
      message: 'Update event items successfully',
      data,
    };
  }

  @Get('budget-summary')
  async getEventBudgetSummary(
    @Param('eventId') eventId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventItemService.getEventBudgetSummary(eventId, user);
    return {
      message: 'Get event budget summary successfully',
      data: { summary: data },
    };
  }
}

