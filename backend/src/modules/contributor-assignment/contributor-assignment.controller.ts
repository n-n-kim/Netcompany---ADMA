import { Controller } from '@nestjs/common';
import { ContributorAssignmentService } from './services/contributor-assignment.service';

@Controller('events/:eventId/contributors')
export class ContributorAssignmentController {
  constructor(private readonly contributorAssignmentService: ContributorAssignmentService) {}
}
