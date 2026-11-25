import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { BaseRepository, PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { RoleName } from 'src/common/enums/role-name.enum';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { Vendor } from './entities/vendor.entity';
import { Item } from '../item/entities/item.entity';
import { AnnualPurchaseItem } from '../annual-purchase/entities/annual-purchase-item.entity';
import { CreateVendorBody, PatchVendorBody, VendorListQuery } from './vendor.dto';

export class VendorRepository extends BaseRepository<Vendor> {}

/** Roles that may add a vendor (club owners while building their plan, the board). */
const CAN_CREATE = new Set<RoleName>([RoleName.CLUB_OWNER, RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER]);

/**
 * Vendors are shared by the whole system: everyone signed in can read them, club owners and the
 * board add them, and a vendor is changed / deleted by the club that added it (anyone of it) or the Chairman.
 */
@Injectable()
export class VendorService {
  constructor(
    private readonly vendorRepository: VendorRepository,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    @InjectRepository(AnnualPurchaseItem) private readonly annualRepository: Repository<AnnualPurchaseItem>,
  ) {}

  async findAll(query: VendorListQuery): Promise<PaginationResult<Vendor>> {
    const where = buildWhere<Vendor>(query, {
      idLists: ['createdById', 'clubId'],
      equals: ['name', 'contactName', 'phone', 'email', 'note'],
    });
    if (query.q) where.name = ILike(`%${query.q.replace(/[%_]/g, '\\$&')}%`);
    return this.vendorRepository.findWithPagination({ where, order: { name: 'ASC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string): Promise<Vendor> {
    const vendor = await this.vendorRepository.findOneBy({ id });
    if (!vendor) throw new NotFoundException('Vendor not found');
    return vendor;
  }

  async create(body: CreateVendorBody, user: UserPayload): Promise<Vendor> {
    if (!CAN_CREATE.has(user.roleName)) throw new ForbiddenException('Only a club owner or the board can add a vendor');
    return this.save(this.vendorRepository.create({ ...this.clean(body), createdById: user.userId, clubId: user.clubId }));
  }

  async update(id: string, body: PatchVendorBody, user: UserPayload): Promise<Vendor> {
    const vendor = await this.findOne(id);
    this.ensureCanChange(vendor, user);
    Object.assign(vendor, this.clean(body));
    return this.save(vendor);
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const vendor = await this.findOne(id);
    this.ensureCanChange(vendor, user);
    const used =
      (await this.itemRepository.exists({ where: { vendorId: id }, withDeleted: true })) ||
      (await this.annualRepository.exists({ where: { vendorId: id }, withDeleted: true }));
    if (used) throw new ConflictException('This vendor is used by budget items and cannot be deleted');
    await this.vendorRepository.softDelete({ id });
  }

  private ensureCanChange(vendor: Vendor, user: UserPayload): void {
    const sameClub = Boolean(vendor.clubId) && vendor.clubId === user.clubId;
    if (user.roleName !== RoleName.CHAIRMAN && vendor.createdById !== user.userId && !sameClub) {
      throw new ForbiddenException('Only the club that added this vendor or the Chairman can change it');
    }
  }

  private clean<T extends Partial<CreateVendorBody>>(body: T): Partial<Vendor> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) result[key] = value === '' ? null : value;
    }
    return result as Partial<Vendor>;
  }

  private async save(vendor: Vendor): Promise<Vendor> {
    try {
      return await this.vendorRepository.save(vendor);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('A vendor with this name already exists');
      throw error;
    }
  }
}
