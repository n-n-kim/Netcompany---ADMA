import { Injectable } from '@nestjs/common';
import { VendorRepository } from '../repositories/vendor.repository';
import { Vendor } from '../entities/vendor.entity';

@Injectable()
export class VendorService {
  constructor(private readonly vendorRepository: VendorRepository) {}

  async findByEventId(eventId: string): Promise<Vendor[]> {
    return this.vendorRepository.find({
      where: { eventId } as any,
      order: { sortOrder: 'ASC' } as any,
    });
  }

  async findById(id: string): Promise<Vendor | null> {
    return this.vendorRepository.findOne({ where: { id } as any });
  }
}

