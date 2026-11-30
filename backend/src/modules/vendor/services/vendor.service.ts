import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike, FindOptionsWhere, IsNull } from 'typeorm';
import { RoleName } from 'src/common/enums/role-name.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere, isUniqueViolation } from 'src/common/zod/list.zod';
import { AnnualPurchaseItem } from '../../annual-purchase/entities/annual-purchase-item.entity';
import { EventVendor } from '../../event-vendor/entities/event-vendor.entity';
import { Item } from '../../item/entities/item.entity';
import { VendorListQuery } from '../dto/queries/vendor-list-query.dto';
import { CreateVendorBody } from '../dto/requests/create-vendor-body.dto';
import { PatchVendorBody } from '../dto/requests/patch-vendor-body.dto';
import { Vendor } from '../entities/vendor.entity';
import { VendorRepository } from '../repositories/vendor.repository';

/** Roles that may add a vendor (club owners while building their plan, the board). */
export const CAN_CREATE = new Set<RoleName>([RoleName.CLUB_OWNER, RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER]);

/** Board roles: they see every vendor (to review plans) and manage the shared ones. */
export const VENDOR_BOARD = new Set<RoleName>([RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER, RoleName.SYSTEM_ADMIN]);

/** A club sees its own vendors and the shared ones (club_id NULL); the board sees all. */
export function canSeeVendor(vendor: Pick<Vendor, 'clubId'>, clubId: string | null | undefined, isBoard = false): boolean {
  return isBoard || vendor.clubId === null || (Boolean(clubId) && vendor.clubId === clubId);
}

/**
 * A vendor belongs to the club that added it: only members of that club see, change and delete it;
 * other clubs never get it. Vendors added by the board are shared by every club and changed by the board.
 */
@Injectable()
export class VendorService {
  constructor(
    private readonly vendorRepository: VendorRepository,
    @InjectRepository(Item) private readonly itemRepository: Repository<Item>,
    @InjectRepository(AnnualPurchaseItem) private readonly annualRepository: Repository<AnnualPurchaseItem>,
    @InjectRepository(EventVendor) private readonly eventVendorRepository: Repository<EventVendor>,
  ) {}

  async findAll(query: VendorListQuery, user: UserPayload): Promise<PaginationResult<Vendor>> {
    const where = buildWhere<Vendor>(query, {
      idLists: ['createdById', 'clubId'],
      equals: ['name', 'contactName', 'phone', 'email', 'note'],
    });
    // q: any of the contact fields contains the text (OR), still narrowed to what the user may see
    const term = query.q ? ILike(`%${query.q.replace(/[%_]/g, '\\$&')}%`) : null;
    const variants: FindOptionsWhere<Vendor>[] = term
      ? (['name', 'contactName', 'phone', 'email'] as const).map((k) => ({ ...where, [k]: term }))
      : [where];
    const scoped = variants.flatMap((w) => [this.visible(w, user)].flat());
    return this.vendorRepository.findWithPagination({ where: scoped, order: { name: 'ASC' }, page: query.page, limit: query.limit });
  }

  async findOne(id: string, user: UserPayload): Promise<Vendor> {
    const vendor = await this.vendorRepository.findOneBy({ id });
    if (!vendor || !canSeeVendor(vendor, user.clubId, VENDOR_BOARD.has(user.roleName))) throw new NotFoundException('Vendor not found');
    return vendor;
  }

  /** Narrow a filter to what the user may see: own club + shared for a club member, everything for the board. */
  private visible(where: FindOptionsWhere<Vendor>, user: UserPayload): FindOptionsWhere<Vendor> | FindOptionsWhere<Vendor>[] {
    if (VENDOR_BOARD.has(user.roleName)) return where;
    const shared = { ...where, clubId: IsNull() };
    return user.clubId ? [{ ...where, clubId: user.clubId }, shared] : shared;
  }

  async create(body: CreateVendorBody, user: UserPayload): Promise<Vendor> {
    if (!CAN_CREATE.has(user.roleName)) throw new ForbiddenException('Only a club owner or the board can add a vendor');
    return this.save(this.vendorRepository.create({ ...this.clean(body), createdById: user.userId, clubId: user.clubId ?? null }));
  }

  async update(id: string, body: PatchVendorBody, user: UserPayload): Promise<Vendor> {
    const vendor = await this.findOne(id, user);
    this.ensureCanChange(vendor, user);
    Object.assign(vendor, this.clean(body));
    return this.save(vendor);
  }

  async remove(id: string, user: UserPayload): Promise<void> {
    const vendor = await this.findOne(id, user);
    this.ensureCanChange(vendor, user);
    const used =
      (await this.itemRepository.exists({ where: { vendorId: id }, withDeleted: true })) ||
      (await this.annualRepository.exists({ where: { vendorId: id }, withDeleted: true }));
    if (used) throw new ConflictException('This vendor is used by budget items and cannot be deleted');
    if (await this.eventVendorRepository.exists({ where: { vendorId: id } })) {
      throw new ConflictException('This vendor is chosen for an event; remove it from the event first');
    }
    await this.vendorRepository.softDelete({ id });
  }

  /** Club vendor: any member of that club. Shared vendor: the board. Not based on who created it. */
  private ensureCanChange(vendor: Vendor, user: UserPayload): void {
    const allowed = vendor.clubId ? vendor.clubId === user.clubId : VENDOR_BOARD.has(user.roleName);
    if (!allowed) {
      throw new ForbiddenException(
        vendor.clubId ? 'Only members of the club that owns this vendor can change it' : 'Only the board can change a shared vendor',
      );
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
      if (isUniqueViolation(error)) throw new ConflictException('Your club already has a vendor with this name');
      throw error;
    }
  }
}
