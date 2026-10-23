import { BaseRepository } from 'src/common/repository/base.repository';
import { BudgetPlan } from '../entities/budget-plan.entity';
import { Injectable } from '@nestjs/common';

@Injectable()
export class BudgetPlanRepository extends BaseRepository<BudgetPlan> {}

