import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { AgendaItemListQueryDto } from './dto/queries/agenda-item-list-query.dto';
import { CreateAgendaItemBodyDto } from './dto/requests/create-agenda-item-body.dto';
import { PatchAgendaItemBodyDto } from './dto/requests/patch-agenda-item-body.dto';
import { ReorderAgendaBodyDto } from './dto/requests/reorder-agenda-body.dto';
import { AgendaItemService } from './services/agenda-item.service';

@Controller('agenda-items')
export class AgendaItemController {
  constructor(private readonly agendaService: AgendaItemService) {}

  @Get()
  async findAll(@Query() query: AgendaItemListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.agendaService.findAll(query, user);
    return { message: 'Get agenda item list successfully', data: { agendaItems: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(@Body() body: CreateAgendaItemBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create agenda item successfully', data: { agendaItem: await this.agendaService.create(body, user) } };
  }

  /** Before `:id` so "reorder" is not read as an id. */
  @Patch('reorder')
  async reorder(@Body() body: ReorderAgendaBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Reorder agenda successfully', data: { agendaItems: await this.agendaService.reorder(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchAgendaItemBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update agenda item successfully', data: { agendaItem: await this.agendaService.update(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.agendaService.remove(id, user);
  }
}
