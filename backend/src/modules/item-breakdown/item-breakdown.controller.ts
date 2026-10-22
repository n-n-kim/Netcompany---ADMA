import { Controller, Get, Query } from '@nestjs/common';
import { ItemBreakdownService } from './services/item-breakdown.service';
import { ItemBreakdownQueryDto } from './dtos/queries/item-breakdown-query.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('item-breakdowns')
export class ItemBreakdownController {
  constructor(private readonly itemBreakdownService: ItemBreakdownService) {}

  @Get('/')
  @Public()
  async getBreakdowns(@Query() query: ItemBreakdownQueryDto): Promise<CoreResponse> {
    const data = await this.itemBreakdownService.getBreakdowns(query);
    return {
      message: 'Get item breakdowns successfully',
      data: {
        breakdowns: data,
      },
    };
  }
}

