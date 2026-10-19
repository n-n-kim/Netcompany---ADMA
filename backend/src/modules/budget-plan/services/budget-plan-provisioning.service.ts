import { Injectable, Logger } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

export interface ProvisionParams {
  fiscalYearIds?: string[];
  clubIds?: string[];
}

@Injectable()
export class BudgetPlanProvisioningService {
  private readonly logger = new Logger(BudgetPlanProvisioningService.name);

  constructor(private readonly dataSource: DataSource) {}

  async provision(
    params: ProvisionParams,
    actorId: string,
    existingManager?: EntityManager,
  ): Promise<{ created: number }> {
    const runInTx = async (manager: EntityManager) => {
      // Ensure effective actor exists in database to avoid foreign key violations
      let effectiveActorId = actorId;
      const userCheck = await manager.query(`SELECT id FROM "user" WHERE id = $1 LIMIT 1`, [actorId]);
      if (userCheck.length === 0) {
        const fallbackUser = await manager.query(`SELECT id FROM "user" ORDER BY created_at ASC LIMIT 1`);
        if (fallbackUser.length > 0) {
          effectiveActorId = fallbackUser[0].id;
        } else {
          this.logger.warn('No user exists in table "user" to assign created_by for budget_plan.');
          return { created: 0 };
        }
      }

      // 1. Find target active clubs
      let clubQuery = `SELECT id FROM club WHERE status = 'ACTIVE'`;
      const clubQueryParams: any[] = [];
      if (params.clubIds && params.clubIds.length > 0) {
        clubQueryParams.push(params.clubIds);
        clubQuery += ` AND id = ANY($1)`;
      }
      const clubs = await manager.query(clubQuery, clubQueryParams);
      if (clubs.length === 0) {
        return { created: 0 };
      }

      // 2. Find published fiscal years still open for submission
      let fyQuery = `
        SELECT id FROM fiscal_year 
        WHERE status = 'PUBLISHED' 
          AND (submission_deadline_date IS NULL OR now() <= submission_deadline_date)
      `;
      const fyQueryParams: any[] = [];
      if (params.fiscalYearIds && params.fiscalYearIds.length > 0) {
        fyQueryParams.push(params.fiscalYearIds);
        fyQuery += ` AND id = ANY($1)`;
      }
      const fiscalYears = await manager.query(fyQuery, fyQueryParams);
      if (fiscalYears.length === 0) {
        return { created: 0 };
      }

      let totalCreated = 0;

      // 3. For each pair of (club, fiscal_year), insert plan if not exists
      for (const club of clubs) {
        for (const fy of fiscalYears) {
          // Identify club owner user if exists
          const ownerRows = await manager.query(
            `SELECT id FROM "user" WHERE club_id = $1 AND role_name = 'CLUB_OWNER' LIMIT 1`,
            [club.id],
          );
          const ownerId = ownerRows[0]?.id || null;

          const insertedPlans = await manager.query(
            `
            INSERT INTO budget_plan (club_id, fiscal_year_id, owner_id, status, created_by)
            VALUES ($1, $2, $3, 'DRAFT', $4)
            ON CONFLICT (club_id, fiscal_year_id) DO NOTHING
            RETURNING id
            `,
            [club.id, fy.id, ownerId, effectiveActorId],
          );

          if (insertedPlans.length > 0) {
            const planId = insertedPlans[0].id;
            // Create initial draft version
            await manager.query(
              `
              INSERT INTO budget_plan_version (budget_plan_id, version_no, status, created_at, updated_at)
              VALUES ($1, NULL, 'DRAFT', now(), now())
              ON CONFLICT DO NOTHING
              `,
              [planId],
            );
            totalCreated++;
          }
        }
      }

      this.logger.log(`Provisioned ${totalCreated} budget plans.`);
      return { created: totalCreated };
    };

    if (existingManager) {
      return runInTx(existingManager);
    }
    return this.dataSource.transaction(runInTx);
  }
}
