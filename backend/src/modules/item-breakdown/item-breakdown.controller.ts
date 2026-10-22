import { Controller } from '@nestjs/common';
import { ItemBreakdownService } from './services/item-breakdown.service';

@Controller('item-breakdowns')
export class ItemBreakdownController {
  constructor(private readonly itemBreakdownService: ItemBreakdownService) {}
}
