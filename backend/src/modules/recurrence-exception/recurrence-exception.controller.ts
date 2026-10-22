import { Controller } from '@nestjs/common';
import { RecurrenceExceptionService } from './services/recurrence-exception.service';

@Controller('events/:eventId/exceptions')
export class RecurrenceExceptionController {
  constructor(private readonly recurrenceExceptionService: RecurrenceExceptionService) {}
}
