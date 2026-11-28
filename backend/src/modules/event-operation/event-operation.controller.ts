import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { EventOperationQueryDto } from './dto/queries/event-operation-query.dto';
import { EventOperationService } from './services/event-operation.service';

@Controller('event-operations')
export class EventOperationController {
  constructor(private readonly service: EventOperationService) {}

  @Get()
  async board(@Query() query: EventOperationQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get event operations successfully', data: await this.service.board(query, user) };
  }
}
