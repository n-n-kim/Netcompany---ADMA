import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AgendaItemService } from './services/agenda-item.service';
import { AgendaItemListQueryDto } from './dtos/queries/agenda-item-list-query.dto';
import { CreateAgendaItemBodyDto, PatchAgendaItemBodyDto } from './dtos/requests/agenda-item-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('agenda-items')
export class AgendaItemController {
  constructor(private readonly agendaItemService: AgendaItemService) {}

  @Get()
  async findAll(@Query() query: AgendaItemListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.agendaItemService.findAll(query, user);
    return { message: 'Get agenda item list successfully', data: { agendaItems: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateAgendaItemBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const agendaItem = await this.agendaItemService.create(body, user);
    setLocation(res, 'agenda-items', agendaItem.id);
    return { message: 'Create agenda item successfully', data: { agendaItem } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const agendaItem = await this.agendaItemService.findOne(id, user);
    return { message: 'Get agenda item successfully', data: { agendaItem } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchAgendaItemBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const agendaItem = await this.agendaItemService.update(id, body, user);
    return { message: 'Update agenda item successfully', data: { agendaItem } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.agendaItemService.remove(id, user);
  }
}
