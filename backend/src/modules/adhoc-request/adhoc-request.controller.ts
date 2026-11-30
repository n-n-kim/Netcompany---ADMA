import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { AdhocRequestListQueryDto } from './dto/queries/adhoc-request-list-query.dto';
import { AdhocRequestService } from './services/adhoc-request.service';

@Controller('adhoc-requests')
export class AdhocRequestController {
  constructor(private readonly service: AdhocRequestService) {}

  @Get()
  async findAll(@Query() query: AdhocRequestListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get ad-hoc request list successfully', data: { adhocRequests: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get ad-hoc request successfully', data: { adhocRequest: await this.service.findOne(id, user) } };
  }

  // Created with its single event (POST /events { adhoc: true }); its title follows the event.

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.remove(id, user);
  }
}
