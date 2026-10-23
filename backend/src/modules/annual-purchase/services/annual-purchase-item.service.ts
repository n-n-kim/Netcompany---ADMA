import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AnnualPurchaseItemRepository } from '../repositories/annual-purchase-item.repository';
import {
  CreateAnnualPurchaseDto,
  PatchAnnualPurchaseDto,
} from '../dtos/requests/annual-purchase-requests.dto';
import { RoleName } from 'src/common/enums/role-name.enum';
import { UserPayload } from 'src/common/types/user-payload';

@Injectable()
export class AnnualPurchaseItemService {
  constructor(
    private readonly repo: AnnualPurchaseItemRepository,
    private readonly dataSource: DataSource,
  ) {}

  private isClubOwner(user: UserPayload): boolean {
    return user.roleName === RoleName.CLUB_OWNER;
  }

  private async getUserClubId(userId: string): Promise<string | null> {
    const rows = await this.dataSource.query(`SELECT club_id FROM "user" WHERE id = $1`, [userId]);
    return rows[0]?.club_id || null;
  }

  private async assertDraftVersion(versionId: string, user: UserPayload): Promise<any> {
    const rows = await this.dataSource.query(
      `
      SELECT v.*, bp.club_id, fy.submission_deadline_date
      FROM budget_plan_version v
      JOIN budget_plan bp ON bp.id = v.budget_plan_id
      JOIN fiscal_year fy ON fy.id = bp.fiscal_year_id
      WHERE v.id = $1
      `,
      [versionId],
    );
    if (rows.length === 0) throw new NotFoundException('Version not found');
    const version = rows[0];

    const userClubId = await this.getUserClubId(user.userId);
    if (!this.isClubOwner(user) || version.club_id !== userClubId) {
      throw new ForbiddenException('Only the Club Owner of this club can modify annual purchases');
    }
    if (version.status !== 'DRAFT') {
      throw new ConflictException('Version is immutable because it is not in DRAFT status');
    }
    if (version.submission_deadline_date && new Date() > new Date(version.submission_deadline_date)) {
      throw new ConflictException('The submission deadline for this fiscal year has passed');
    }
    return version;
  }

  /** The vendor must be in the vendor list of the same plan version. */
  private async assertVendorOfVersion(vendorId: string, versionId: string): Promise<void> {
    const rows = await this.dataSource.query(
      `SELECT 1 FROM vendor WHERE id = $1 AND budget_plan_version_id = $2`,
      [vendorId, versionId],
    );
    if (rows.length === 0) {
      throw new BadRequestException('vendorId must be a vendor of the same plan version');
    }
  }

  async getAnnualPurchasesByVersion(versionId: string, user: UserPayload): Promise<any> {
    const versionRows = await this.dataSource.query(
      `
      SELECT v.*, bp.club_id
      FROM budget_plan_version v
      JOIN budget_plan bp ON bp.id = v.budget_plan_id
      WHERE v.id = $1
      `,
      [versionId],
    );
    if (versionRows.length === 0) throw new NotFoundException('Version not found');
    const version = versionRows[0];

    const userClubId = await this.getUserClubId(user.userId);
    const isCO = this.isClubOwner(user);

    if (isCO && version.club_id !== userClubId) throw new NotFoundException('Version not found');
    if (!isCO && version.status === 'DRAFT') throw new NotFoundException('Version not found');

    const items = await this.dataSource.query(
      `
      SELECT * FROM annual_purchase_item
      WHERE budget_plan_version_id = $1
      ORDER BY sort_order ASC, created_at ASC
      `,
      [versionId],
    );

    let total = 0;
    const formattedItems = items.map((i: any) => {
      const qty = Number(i.quantity);
      const unitPrice = Number(i.unit_price);
      const totalAmount = Math.round(qty * unitPrice);
      total += totalAmount;

      return {
        id: i.id,
        budgetPlanVersionId: i.budget_plan_version_id,
        lineageId: i.lineage_id,
        vendorId: i.vendor_id,
        name: i.name,
        description: i.description,
        quantity: qty,
        unitPrice,
        totalAmount,
        sortOrder: i.sort_order,
        createdAt: i.created_at,
        updatedAt: i.updated_at,
      };
    });

    return {
      items: formattedItems,
      total,
    };
  }

  async createAnnualPurchase(
    versionId: string,
    dto: CreateAnnualPurchaseDto,
    user: UserPayload,
  ): Promise<any> {
    await this.assertDraftVersion(versionId, user);
    if (dto.vendorId) await this.assertVendorOfVersion(dto.vendorId, versionId);

    const rows = await this.dataSource.query(
      `
      INSERT INTO annual_purchase_item (budget_plan_version_id, lineage_id, vendor_id, name, description, quantity, unit_price, sort_order)
      VALUES ($1, gen_random_uuid(), $2, $3, $4, $5, $6, $7)
      RETURNING *
      `,
      [
        versionId,
        dto.vendorId || null,
        dto.name,
        dto.description || null,
        dto.quantity,
        dto.unitPrice,
        dto.sortOrder ?? 0,
      ],
    );

    const i = rows[0];
    const qty = Number(i.quantity);
    const unitPrice = Number(i.unit_price);

    return {
      id: i.id,
      budgetPlanVersionId: i.budget_plan_version_id,
      lineageId: i.lineage_id,
      vendorId: i.vendor_id,
      name: i.name,
      description: i.description,
      quantity: qty,
      unitPrice,
      totalAmount: Math.round(qty * unitPrice),
      sortOrder: i.sort_order,
      createdAt: i.created_at,
      updatedAt: i.updated_at,
    };
  }

  async patchAnnualPurchase(
    itemId: string,
    dto: PatchAnnualPurchaseDto,
    user: UserPayload,
  ): Promise<any> {
    const itemRows = await this.dataSource.query(
      `SELECT budget_plan_version_id FROM annual_purchase_item WHERE id = $1`,
      [itemId],
    );
    if (itemRows.length === 0) throw new NotFoundException('Annual purchase item not found');
    await this.assertDraftVersion(itemRows[0].budget_plan_version_id, user);
    if (dto.vendorId) await this.assertVendorOfVersion(dto.vendorId, itemRows[0].budget_plan_version_id);

    const updateFields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (dto.name !== undefined) {
      updateFields.push(`name = $${idx++}`);
      values.push(dto.name);
    }
    if (dto.vendorId !== undefined) {
      updateFields.push(`vendor_id = ${idx++}`);
      values.push(dto.vendorId);
    }
    if (dto.description !== undefined) {
      updateFields.push(`description = ${idx++}`);
      values.push(dto.description);
    }
    if (dto.quantity !== undefined) {
      updateFields.push(`quantity = $${idx++}`);
      values.push(dto.quantity);
    }
    if (dto.unitPrice !== undefined) {
      updateFields.push(`unit_price = $${idx++}`);
      values.push(dto.unitPrice);
    }
    if (dto.sortOrder !== undefined) {
      updateFields.push(`sort_order = $${idx++}`);
      values.push(dto.sortOrder);
    }

    if (updateFields.length > 0) {
      updateFields.push(`updated_at = now()`);
      values.push(itemId);
      await this.dataSource.query(
        `UPDATE annual_purchase_item SET ${updateFields.join(', ')} WHERE id = $${idx}`,
        values,
      );
    }

    const rows = await this.dataSource.query(
      `SELECT * FROM annual_purchase_item WHERE id = $1`,
      [itemId],
    );
    const i = rows[0];
    const qty = Number(i.quantity);
    const unitPrice = Number(i.unit_price);

    return {
      id: i.id,
      budgetPlanVersionId: i.budget_plan_version_id,
      lineageId: i.lineage_id,
      vendorId: i.vendor_id,
      name: i.name,
      description: i.description,
      quantity: qty,
      unitPrice,
      totalAmount: Math.round(qty * unitPrice),
      sortOrder: i.sort_order,
      createdAt: i.created_at,
      updatedAt: i.updated_at,
    };
  }

  async deleteAnnualPurchase(itemId: string, user: UserPayload): Promise<void> {
    const itemRows = await this.dataSource.query(
      `SELECT budget_plan_version_id FROM annual_purchase_item WHERE id = $1`,
      [itemId],
    );
    if (itemRows.length === 0) throw new NotFoundException('Annual purchase item not found');
    await this.assertDraftVersion(itemRows[0].budget_plan_version_id, user);

    await this.repo.delete(itemId);
  }
}


