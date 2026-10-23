import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { AgendaItem } from '../entities/agenda-item.entity';

@Injectable()
export class AgendaItemRepository extends BaseRepository<AgendaItem> {}

