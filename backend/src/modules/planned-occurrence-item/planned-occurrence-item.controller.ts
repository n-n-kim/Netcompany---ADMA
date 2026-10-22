import { Controller, Put, Param, Body, Req } from '@nestjs/common';
import { Request } from 'express';
import { PlannedOccurrenceItemService } from './services/planned-occurrence-item.service';
import { PutItemSelectionsDto } from './dtos/requests/put-item-selections.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('events/:eventId/sessions/:originalDate/item-selections')
export class PlannedOccurrenceItemController {
  constructor(private readonly poiService: PlannedOccurrenceItemService) {}

  @Put()
  async updateItemSelections(
    @Param('eventId') eventId: string,
    @Param('originalDate') originalDate: string,
    @Body() dto: PutItemSelectionsDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.poiService.updateItemSelections(eventId, originalDate, dto, user);
    return {
      message: 'Update session item selections successfully',
      data,
    };
  }
}

