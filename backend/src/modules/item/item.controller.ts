import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { ItemListQueryDto } from './dto/queries/item-list-query.dto';
import { CreateItemBodyDto } from './dto/requests/create-item-body.dto';
import { PatchItemBodyDto } from './dto/requests/patch-item-body.dto';
import { DetachItemBodyDto } from './dto/requests/detach-item-body.dto';
import { ItemService } from './services/item.service';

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

  /** Edit the item for one session only (the item leaves it, a changed copy takes its place). */
  @Post(':id/detach')
  async detach(@Param('id', ParseUUIDPipe) id: string, @Body() body: DetachItemBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Item edited for this session', data: { item: await this.itemService.detach(id, body, user) } };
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
