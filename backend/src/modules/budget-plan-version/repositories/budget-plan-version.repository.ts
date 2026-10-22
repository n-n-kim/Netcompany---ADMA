import { BaseRepository } from 'src/common/repository/base.repository';
import { BudgetPlanVersion } from '../entities/budget-plan-version.entity';
import { Injectable } from '@nestjs/common';

@Injectable()
export class BudgetPlanVersionRepository extends BaseRepository<BudgetPlanVersion> {}

