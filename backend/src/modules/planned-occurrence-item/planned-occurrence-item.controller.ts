import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { PlannedOccurrenceItemService } from './services/planned-occurrence-item.service';
import { PlannedOccurrenceItemListQueryDto } from './dtos/queries/planned-occurrence-item-list-query.dto';
import { CreatePlannedOccurrenceItemBodyDto } from './dtos/requests/planned-occurrence-item-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('planned-occurrence-items')
export class PlannedOccurrenceItemController {
  constructor(private readonly plannedOccurrenceItemService: PlannedOccurrenceItemService) {}

  @Get()
  async findAll(
    @Query() query: PlannedOccurrenceItemListQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const result = await this.plannedOccurrenceItemService.findAll(query, user);
    return {
      message: 'Get planned occurrence item list successfully',
      data: { plannedOccurrenceItems: result.data, pagination: result.pagination },
    };
  }

  @Post()
  async create(
    @Body() body: CreatePlannedOccurrenceItemBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const plannedOccurrenceItem = await this.plannedOccurrenceItemService.create(body, user);
    setLocation(res, 'planned-occurrence-items', plannedOccurrenceItem.id);
    return { message: 'Create planned occurrence item successfully', data: { plannedOccurrenceItem } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const plannedOccurrenceItem = await this.plannedOccurrenceItemService.findOne(id, user);
    return { message: 'Get planned occurrence item successfully', data: { plannedOccurrenceItem } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.plannedOccurrenceItemService.remove(id, user);
  }
}
