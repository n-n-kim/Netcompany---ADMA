import { Controller, Get, Param } from '@nestjs/common';
import { AgendaItemService } from './services/agenda-item.service';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('agenda-items')
export class AgendaItemController {
  constructor(private readonly agendaItemService: AgendaItemService) {}

  @Get('event/:eventId')
  async getByEventId(@Param('eventId') eventId: string): Promise<CoreResponse> {
    const data = await this.agendaItemService.findByEventId(eventId);
    return {
      message: 'Get agenda items successfully',
      data: { agendaItems: data },
    };
  }
}

