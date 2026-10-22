import { Injectable } from '@nestjs/common';
import { AgendaItemRepository } from '../repositories/agenda-item.repository';
import { AgendaItem } from '../entities/agenda-item.entity';

@Injectable()
export class AgendaItemService {
  constructor(private readonly agendaItemRepository: AgendaItemRepository) {}

  async findByEventId(eventId: string): Promise<AgendaItem[]> {
    return this.agendaItemRepository.find({
      where: { eventId } as any,
      order: { sortOrder: 'ASC' } as any,
    });
  }
}

