import { Controller } from '@nestjs/common';
import { EventService } from './services/event.service';

@Controller('versions/:versionId/events')
export class EventController {
  constructor(private readonly eventService: EventService) {}
}
