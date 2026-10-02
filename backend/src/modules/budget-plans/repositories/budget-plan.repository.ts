import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repository/base.repository';
import { BudgetPlan } from '../entities/budget-plan.entity';

@Injectable()
export class BudgetPlanRepository extends BaseRepository<BudgetPlan> {
  findByClubAndFiscalYear(clubId: string, fiscalYearId: string) {
    return this.findOne({ where: { clubId, fiscalYearId } });
  }

  findDetailById(id: string) {
    return this.findOne({
      where: { id },
      relations: {
        club: true,
        fiscalYear: true,
        groups: { items: true },
        history: { actor: true },
      },
      order: {
        groups: { sortOrder: 'ASC', items: { sortOrder: 'ASC' } },
        history: { createdAt: 'DESC' },
      },
    });
  }
}
