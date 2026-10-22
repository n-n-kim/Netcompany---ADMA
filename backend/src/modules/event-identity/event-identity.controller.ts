import { Controller } from '@nestjs/common';
import { EventIdentityService } from './services/event-identity.service';

@Controller('event-identities')
export class EventIdentityController {
  constructor(private readonly eventIdentityService: EventIdentityService) {}
}
