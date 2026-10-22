import {
  Controller,
  Put,
  Delete,
  Param,
  Body,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { RecurrenceExceptionService } from './services/recurrence-exception.service';
import { PutExceptionDto } from './dtos/requests/put-exception.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('events/:eventId/sessions/:originalDate/exception')
export class RecurrenceExceptionController {
  constructor(private readonly exceptionService: RecurrenceExceptionService) {}

  @Put()
  async putException(
    @Param('eventId') eventId: string,
    @Param('originalDate') originalDate: string,
    @Body() dto: PutExceptionDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.exceptionService.putException(eventId, originalDate, dto, user);
    return {
      message: 'Set session exception successfully',
      data: {
        exception: data,
      },
    };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteException(
    @Param('eventId') eventId: string,
    @Param('originalDate') originalDate: string,
    @Req() req: Request,
  ): Promise<void> {
    const user = (req as any).user;
    await this.exceptionService.deleteException(eventId, originalDate, user);
  }
}

