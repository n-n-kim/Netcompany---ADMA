import { EntityManager } from 'typeorm';
import { Vendor } from './entities/vendor.entity';

// Dùng cho BudgetPlanVersionService: chỉ import entity, không inject service/module khác.

/**
 * Copy the vendor list of the source version into the target version (keeping lineage_id).
 * Returns old vendor id → new vendor id, used to re-point event items and annual purchases.
 */
export async function cloneVendors(
  sourceVersionId: string,
  targetVersionId: string,
  manager: EntityManager,
): Promise<Map<string, string>> {
  const vendorIdMap = new Map<string, string>();
  const repo = manager.getRepository(Vendor);

  const vendors = await repo.find({
    where: { budgetPlanVersionId: sourceVersionId },
    order: { sortOrder: 'ASC', createdAt: 'ASC' },
  });
  if (!vendors.length) return vendorIdMap;

  // save() trả mảng cùng thứ tự đầu vào nên map theo chỉ số.
  const created = await repo.save(
    vendors.map((v) => {
      const { id, createdAt, updatedAt, deletedAt, ...rest } = v;
      return repo.create({ ...rest, budgetPlanVersionId: targetVersionId });
    }),
  );
  vendors.forEach((v, i) => vendorIdMap.set(v.id, created[i].id));
  return vendorIdMap;
}
