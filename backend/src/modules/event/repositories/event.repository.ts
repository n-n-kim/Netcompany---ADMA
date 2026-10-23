import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { Event } from '../entities/event.entity';

@Injectable()
export class EventRepository extends BaseRepository<Event> {}

