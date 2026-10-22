import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { EventItem } from '../entities/event-item.entity';

@Injectable()
export class EventItemRepository extends BaseRepository<EventItem> {}

