import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { ItemService } from './item.service';
import { CreateItemBodyDto, ItemListQueryDto, PatchItemBodyDto } from './item.dto';

@Controller('items')
export class ItemController {
  constructor(private readonly itemService: ItemService) {}

  @Get()
  async findAll(@Query() query: ItemListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.itemService.findAll(query, user);
    return { message: 'Get item list successfully', data: { items: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get item successfully', data: { item: await this.itemService.findOne(id, user) } };
  }

  @Post()
  async create(@Body() body: CreateItemBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create item successfully', data: { item: await this.itemService.create(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchItemBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update item successfully', data: { item: await this.itemService.update(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.itemService.remove(id, user);
  }
}

/** Calculation endpoint (not a list): totals of one event. */
@Controller('events')
export class EventBudgetSummaryController {
  constructor(private readonly itemService: ItemService) {}

  @Get(':id/budget-summary')
  async summary(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Get event budget summary successfully',
      data: { budgetSummary: await this.itemService.eventBudgetSummary(id, user) },
    };
  }
}
