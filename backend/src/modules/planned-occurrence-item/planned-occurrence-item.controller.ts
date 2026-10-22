import { Controller } from '@nestjs/common';
import { PlannedOccurrenceItemService } from './services/planned-occurrence-item.service';

@Controller('events/:eventId/sessions/:originalDate/item-selections')
export class PlannedOccurrenceItemController {
  constructor(private readonly poiService: PlannedOccurrenceItemService) {}
}
