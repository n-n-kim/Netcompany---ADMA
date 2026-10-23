import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ItemBreakdownService } from './services/item-breakdown.service';
import { ItemBreakdownListQueryDto } from './dtos/queries/item-breakdown-list-query.dto';
import { CreateItemBreakdownBodyDto } from './dtos/requests/create-item-breakdown.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('item-breakdowns')
export class ItemBreakdownController {
  constructor(private readonly itemBreakdownService: ItemBreakdownService) {}

  @Get()
  async findAll(@Query() query: ItemBreakdownListQueryDto): Promise<CoreResponse> {
    const result = await this.itemBreakdownService.findAll(query);
    return {
      message: 'Get item breakdown list successfully',
      data: { itemBreakdowns: result.data, pagination: result.pagination },
    };
  }

  @Post()
  async create(
    @Body() body: CreateItemBreakdownBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const itemBreakdown = await this.itemBreakdownService.create(body, user);
    setLocation(res, 'item-breakdowns', itemBreakdown.id);
    return { message: 'Create item breakdown successfully', data: { itemBreakdown } };
  }
}
