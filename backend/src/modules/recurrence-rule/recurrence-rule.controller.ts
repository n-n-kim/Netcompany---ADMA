import { Controller } from '@nestjs/common';
import { RecurrenceRuleService } from './services/recurrence-rule.service';

@Controller('events/:eventId/recurrence-rule')
export class RecurrenceRuleController {
  constructor(private readonly recurrenceRuleService: RecurrenceRuleService) {}
}
