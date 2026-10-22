import { Injectable } from '@nestjs/common';
import { ContributorAssignmentRepository } from '../repositories/contributor-assignment.repository';
import { ContributorAssignment } from '../entities/contributor-assignment.entity';

@Injectable()
export class ContributorAssignmentService {
  constructor(private readonly contributorRepository: ContributorAssignmentRepository) {}

  async findByEventId(eventId: string): Promise<ContributorAssignment[]> {
    return this.contributorRepository.find({
      where: { eventId } as any,
      relations: ['user'],
    });
  }
}

