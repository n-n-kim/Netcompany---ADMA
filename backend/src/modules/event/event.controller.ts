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
import { EventService } from './services/event.service';
import { EventListQueryDto } from './dtos/queries/event-list-query.dto';
import { EventSessionsQueryDto } from './dtos/queries/event-sessions-query.dto';
import { CreateEventBodyDto } from './dtos/requests/create-event.dto';
import { PatchEventBodyDto } from './dtos/requests/patch-event.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('events')
export class EventController {
  constructor(private readonly eventService: EventService) {}

  @Get()
  async findAll(@Query() query: EventListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.eventService.findAll(query, user);
    return { message: 'Get event list successfully', data: { events: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateEventBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const event = await this.eventService.create(body, user);
    setLocation(res, 'events', event.id);
    return { message: 'Create event successfully', data: { event } };
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const event = await this.eventService.findOne(id, user);
    return { message: 'Get event successfully', data: { event } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchEventBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const event = await this.eventService.update(id, body, user);
    return { message: 'Update event successfully', data: { event } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.eventService.remove(id, user);
  }

  /** Tính toán, không phải list của resource: danh sách buổi sinh từ rule + exception. */
  @Get(':id/sessions')
  async getSessions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EventSessionsQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const sessions = await this.eventService.getSessions(id, query, user);
    return { message: 'Get event sessions successfully', data: { sessions } };
  }
}
