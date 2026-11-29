import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { UserPayload } from 'src/common/types/user-payload';
import { isClubOwner } from 'src/common/utils/role';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { Club } from '../../club/entities/club.entity';
import { FiscalYear } from '../../fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from '../../fiscal-year/enums/fiscal-year-status.enum';
import { AdhocRequest } from '../entities/adhoc-request.entity';
import { AdhocRequestStatus } from '../enums/adhoc-request-status.enum';

/**
 * A new ad-hoc request, created together with its (only) event by POST /events { adhoc: true }.
 * It belongs to the owner's club and to the fiscal year being operated (never the one being planned).
 */
export async function createAdhocRequest(
  manager: EntityManager,
  user: UserPayload,
  title: string,
): Promise<{ request: AdhocRequest; fiscalYear: FiscalYear }> {
  if (!isClubOwner(user) || !user.clubId) throw new ForbiddenException('Only a club owner can create an ad-hoc event');
  const fiscalYear = await manager.getRepository(FiscalYear).findOneBy({ status: FiscalYearStatus.OPERATING });
  if (!fiscalYear) throw new ConflictException('No fiscal year is running now');
  const club = await manager.getRepository(Club).findOneBy({ id: user.clubId });
  if (!club) throw new NotFoundException('Club not found');

  // Same letters as the club's plan codes (BP-2026-GAM -> GAM)
  const plan = await manager
    .getRepository(BudgetPlan)
    .findOne({ where: { clubId: club.id }, select: { id: true, code: true }, order: { createdAt: 'DESC' } });
  const letters =
    plan?.code.split('-')[2] || club.name.replace(/club/i, '').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 3) || 'CLB';

  const repo = manager.getRepository(AdhocRequest);
  const count = await repo.count({ where: { clubId: club.id, fiscalYearId: fiscalYear.id }, withDeleted: true });
  const request = await repo.save(
    repo.create({
      code: `AH-${fiscalYear.year}-${letters}-${String(count + 1).padStart(2, '0')}`,
      clubId: club.id,
      fiscalYearId: fiscalYear.id,
      title,
      status: AdhocRequestStatus.DRAFT,
      createdById: user.userId,
    }),
  );
  return { request, fiscalYear };
}
