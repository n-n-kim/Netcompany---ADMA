import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { EventService } from './services/event.service';
import { CreateEventDto } from './dtos/requests/create-event.dto';
import { PatchEventDto } from './dtos/requests/patch-event.dto';
import { PreviewRecurrenceDto } from './dtos/requests/preview-recurrence.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller()
export class EventController {
  constructor(private readonly eventService: EventService) {}

  @Get('budget-plan-versions/:versionId/events')
  async getEventsByVersion(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.getEventsByVersion(versionId, user);
    return {
      message: 'Get events successfully',
      data: { events: data },
    };
  }

  @Post('budget-plan-versions/:versionId/events')
  async createEvent(
    @Param('versionId') versionId: string,
    @Body() dto: CreateEventDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.createEvent(versionId, dto, user);
    res.status(HttpStatus.CREATED);
    res.setHeader('Location', `/events/${data.id}`);
    return {
      message: 'Create event successfully',
      data: { event: data },
    };
  }

  @Get('events/:eventId')
  async getEventDetail(
    @Param('eventId') eventId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.getEventDetail(eventId, user);
    return {
      message: 'Get event detail successfully',
      data: { event: data },
    };
  }

  @Put('events/:eventId')
  async updateEvent(
    @Param('eventId') eventId: string,
    @Body() dto: CreateEventDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.updateEvent(eventId, dto, user);
    return {
      message: 'Update event successfully',
      data: { event: data },
    };
  }

  @Patch('events/:eventId')
  async patchEvent(
    @Param('eventId') eventId: string,
    @Body() dto: PatchEventDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.patchEvent(eventId, dto, user);
    return {
      message: 'Patch event successfully',
      data: { event: data },
    };
  }

  @Delete('events/:eventId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteEvent(
    @Param('eventId') eventId: string,
    @Req() req: Request,
  ): Promise<void> {
    const user = (req as any).user;
    await this.eventService.deleteEvent(eventId, user);
  }

  @Post('recurrence-previews')
  @HttpCode(HttpStatus.OK)
  async previewRecurrence(
    @Body() dto: PreviewRecurrenceDto,
  ): Promise<CoreResponse> {
    const data = await this.eventService.previewRecurrence(dto);
    return {
      message: 'Preview recurrence successfully',
      data: { preview: data },
    };
  }

  @Get('events/:eventId/sessions')
  async getEventSessions(
    @Param('eventId') eventId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.getEventSessions(eventId, from, to, user);
    return {
      message: 'Get event sessions successfully',
      data: { sessions: data },
    };
  }

  @Get('events/:eventId/sessions/:originalDate')
  async getEventSessionDetail(
    @Param('eventId') eventId: string,
    @Param('originalDate') originalDate: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.eventService.getEventSessionDetail(eventId, originalDate, user);
    return {
      message: 'Get event session detail successfully',
      data,
    };
  }
}

