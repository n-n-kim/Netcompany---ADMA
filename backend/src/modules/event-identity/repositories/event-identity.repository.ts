import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { EventIdentity } from '../entities/event-identity.entity';

@Injectable()
export class EventIdentityRepository extends BaseRepository<EventIdentity> {}

