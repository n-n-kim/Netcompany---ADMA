import { Controller, Get, Param } from '@nestjs/common';
import { RecurrenceRuleService } from './services/recurrence-rule.service';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('recurrence-rules')
export class RecurrenceRuleController {
  constructor(private readonly recurrenceRuleService: RecurrenceRuleService) {}

  @Get(':eventId')
  async getByEventId(@Param('eventId') eventId: string): Promise<CoreResponse> {
    const data = await this.recurrenceRuleService.findByEventId(eventId);
    return {
      message: 'Get recurrence rule successfully',
      data: { recurrenceRule: data },
    };
  }
}

