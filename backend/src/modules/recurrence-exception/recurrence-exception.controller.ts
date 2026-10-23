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
import { RecurrenceExceptionService } from './services/recurrence-exception.service';
import { RecurrenceExceptionListQueryDto } from './dtos/queries/recurrence-exception-list-query.dto';
import {
  CreateRecurrenceExceptionBodyDto,
  PatchRecurrenceExceptionBodyDto,
} from './dtos/requests/recurrence-exception-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('recurrence-exceptions')
export class RecurrenceExceptionController {
  constructor(private readonly recurrenceExceptionService: RecurrenceExceptionService) {}

  @Get()
  async findAll(
    @Query() query: RecurrenceExceptionListQueryDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const result = await this.recurrenceExceptionService.findAll(query, user);
    return { message: 'Get recurrence exception list successfully', data: { recurrenceExceptions: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateRecurrenceExceptionBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const recurrenceException = await this.recurrenceExceptionService.create(body, user);
    setLocation(res, 'recurrence-exceptions', recurrenceException.id);
    return { message: 'Create recurrence exception successfully', data: { recurrenceException } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const recurrenceException = await this.recurrenceExceptionService.findOne(id, user);
    return { message: 'Get recurrence exception successfully', data: { recurrenceException } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchRecurrenceExceptionBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const recurrenceException = await this.recurrenceExceptionService.update(id, body, user);
    return { message: 'Update recurrence exception successfully', data: { recurrenceException } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.recurrenceExceptionService.remove(id, user);
  }
}
