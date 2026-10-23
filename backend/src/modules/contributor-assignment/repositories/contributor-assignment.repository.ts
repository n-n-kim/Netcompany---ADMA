import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { ContributorAssignment } from '../entities/contributor-assignment.entity';

@Injectable()
export class ContributorAssignmentRepository extends BaseRepository<ContributorAssignment> {}

