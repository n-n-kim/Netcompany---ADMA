import { Controller } from '@nestjs/common';
import { EventItemService } from './services/event-item.service';

@Controller('events/:eventId/items')
export class EventItemController {
  constructor(private readonly eventItemService: EventItemService) {}
}
