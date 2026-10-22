import { Controller, Get, Param } from '@nestjs/common';
import { EventIdentityService } from './services/event-identity.service';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('event-identities')
export class EventIdentityController {
  constructor(private readonly eventIdentityService: EventIdentityService) {}

  @Get(':id')
  async getById(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.eventIdentityService.findById(id);
    return {
      message: 'Get event identity successfully',
      data: { eventIdentity: data },
    };
  }
}

