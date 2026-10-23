import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { Vendor } from '../entities/vendor.entity';

@Injectable()
export class VendorRepository extends BaseRepository<Vendor> {}

