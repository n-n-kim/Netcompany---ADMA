import { Injectable } from '@nestjs/common';
import { EventIdentityRepository } from '../repositories/event-identity.repository';
import { EventIdentity } from '../entities/event-identity.entity';

@Injectable()
export class EventIdentityService {
  constructor(private readonly eventIdentityRepository: EventIdentityRepository) {}

  async create(budgetPlanId: string): Promise<EventIdentity> {
    const identity = this.eventIdentityRepository.create({ budgetPlanId });
    return this.eventIdentityRepository.save(identity);
  }

  async findById(id: string): Promise<EventIdentity | null> {
    return this.eventIdentityRepository.findOne({ where: { id } as any });
  }
}

