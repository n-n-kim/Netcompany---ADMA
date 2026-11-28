import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { OccurrenceListQueryDto } from './dto/queries/occurrence-list-query.dto';
import { OccurrenceService } from './services/occurrence.service';

@Controller('occurrences')
export class OccurrenceController {
  constructor(private readonly occurrenceService: OccurrenceService) {}

  @Get()
  async findAll(@Query() query: OccurrenceListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.occurrenceService.findAll(query, user);
    return { message: 'Get occurrence list successfully', data: { occurrences: result.data, pagination: result.pagination } };
  }
}
