import { Controller, Get, Query, Put, Body } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { EventVendorListQueryDto } from './dto/queries/event-vendor-list-query.dto';
import { SetEventVendorsBodyDto } from './dto/requests/set-event-vendors-body.dto';
import { EventVendorService } from './services/event-vendor.service';

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('event-vendors')
export class EventVendorController {
  constructor(private readonly eventVendorService: EventVendorService) {}

  @Get()
  async findAll(@Query() query: EventVendorListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get event vendors successfully', data: { eventVendors: await this.eventVendorService.findAll(query, user) } };
  }

  @Put()
  async set(@Body() body: SetEventVendorsBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update event vendors successfully', data: { eventVendors: await this.eventVendorService.set(body, user) } };
  }
}
