import { Controller, Get, Param } from '@nestjs/common';
import { ContributorAssignmentService } from './services/contributor-assignment.service';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('contributor-assignments')
export class ContributorAssignmentController {
  constructor(private readonly contributorService: ContributorAssignmentService) {}

  @Get('event/:eventId')
  async getByEventId(@Param('eventId') eventId: string): Promise<CoreResponse> {
    const data = await this.contributorService.findByEventId(eventId);
    return {
      message: 'Get contributor assignments successfully',
      data: { contributors: data },
    };
  }
}

