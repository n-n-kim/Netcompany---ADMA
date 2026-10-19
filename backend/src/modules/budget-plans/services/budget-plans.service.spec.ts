import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { RoleName } from 'src/common/enums/role-name.enum';
import { Club } from 'src/modules/club/entities/club.entity';
import { ClubStatus } from 'src/modules/club/enums/club-status.enum';
import { ClubRepository } from 'src/modules/club/repositories/club.repository';
import { FiscalYear } from 'src/modules/fiscal-year/entities/fiscal-year.entity';
import { FiscalYearStatus } from 'src/modules/fiscal-year/enums/fiscal-year-status.enum';
import { FiscalYearRepository } from 'src/modules/fiscal-year/repositories/fiscal-year.repository';
import { User } from 'src/modules/user/entities/user.entity';
import { UserRole } from 'src/modules/user/enums/user-role.enum';
import { UserRepository } from 'src/modules/user/repositories/user.repository';
import { DataSource } from 'typeorm';
import { BudgetPlan } from '../entities/budget-plan.entity';
import { BudgetPlanStatus } from '../enums/budget-plan-status.enum';
import { BudgetPlanRepository } from '../repositories/budget-plan.repository';
import { BudgetPlansService } from './budget-plans.service';

const ACTOR_ID = '00000000-0000-4000-8000-000000000101';
const CLUB_ID = '00000000-0000-4000-8000-000000000201';
const OTHER_CLUB_ID = '00000000-0000-4000-8000-000000000202';
const FISCAL_YEAR_ID = '00000000-0000-4000-8000-000000000301';
const PLAN_ID = '00000000-0000-4000-8000-000000000401';

type FixtureOptions = {
  actorRole?: RoleName;
  actorClubId?: string | null;
  clubStatus?: ClubStatus;
  fiscalYearStatus?: FiscalYearStatus;
  submissionOpenDate?: Date;
  submissionDeadlineDate?: Date;
  existingPlan?: BudgetPlan | null;
};

function createFixture(options: FixtureOptions = {}) {
  const now = Date.now();
  const actor = {
    id: ACTOR_ID,
    name: 'Test User',
    email: 'test@net.com',
    role: UserRole.MEMBER,
    roleName: options.actorRole ?? RoleName.CLUB_OWNER,
    clubId:
      options.actorClubId === undefined ? CLUB_ID : options.actorClubId,
  } as User;
  const club = {
    id: CLUB_ID,
    name: 'Ping Pong Club',
    status: options.clubStatus ?? ClubStatus.ACTIVE,
  } as Club;
  const fiscalYear = {
    id: FISCAL_YEAR_ID,
    title: 'Fiscal Year 2027',
    year: 2027,
    status: options.fiscalYearStatus ?? FiscalYearStatus.PUBLISHED,
    submissionOpenDate:
      options.submissionOpenDate ?? new Date(now - 60_000),
    submissionDeadlineDate:
      options.submissionDeadlineDate ?? new Date(now + 60_000),
    startedDate: new Date('2027-01-01T00:00:00.000Z'),
    endedDate: new Date('2027-12-31T23:59:59.000Z'),
    targetBudgetPool: 100_000_000,
    createdAt: new Date(now),
    updatedAt: new Date(now),
    deletedAt: new Date(now),
  } as FiscalYear;
  const savedEntities: unknown[] = [];

  const userRepository = {
    findOne: async () => actor,
  } as unknown as UserRepository;
  const clubRepository = {
    findOne: async ({ where }: { where: { id: string } }) =>
      where.id === CLUB_ID ? club : null,
  } as unknown as ClubRepository;
  const fiscalYearRepository = {
    findOne: async () => fiscalYear,
  } as unknown as FiscalYearRepository;
  const budgetPlanRepository = {
    findByClubAndFiscalYear: async () => options.existingPlan ?? null,
    findDetailById: async () => {
      const plan = savedEntities.find(
        (entity) => (entity as { id?: string }).id === PLAN_ID,
      ) as BudgetPlan | undefined;
      return plan
        ? Object.assign(plan, { club, fiscalYear, groups: [], history: [] })
        : null;
    },
  } as unknown as BudgetPlanRepository;

  const manager = {
    create: (entityType: unknown, data: Record<string, unknown>) => {
      if (entityType === BudgetPlan) {
        return {
          ...data,
          id: PLAN_ID,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      return { ...data, id: 'history-id', createdAt: new Date() };
    },
    save: async (entity: unknown) => {
      savedEntities.push(entity);
      return entity;
    },
  };
  const dataSource = {
    transaction: async (work: (transactionManager: typeof manager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;

  return {
    service: new BudgetPlansService(
      budgetPlanRepository,
      userRepository,
      clubRepository,
      fiscalYearRepository,
      dataSource,
    ),
    savedEntities,
  };
}

describe('BudgetPlansService.createDraft', () => {
  it('creates a DRAFT for the Club Owner own club and writes history', async () => {
    const { service, savedEntities } = createFixture();

    const result = await service.createDraft(ACTOR_ID, {
      fiscalYearId: FISCAL_YEAR_ID,
      description: 'Annual plan',
    });

    assert.equal(result.id, PLAN_ID);
    assert.equal(result.clubId, CLUB_ID);
    assert.equal(result.status, BudgetPlanStatus.DRAFT);
    assert.equal(result.totalPlannedAmount, '0');
    assert.equal(savedEntities.length, 2);
  });

  it('requires Chairman to select a club', async () => {
    const { service } = createFixture({ actorRole: RoleName.CHAIRMAN });

    await assert.rejects(
      service.createDraft(ACTOR_ID, { fiscalYearId: FISCAL_YEAR_ID }),
      BadRequestException,
    );
  });

  it('lets Chairman create a DRAFT for a selected active club', async () => {
    const { service } = createFixture({
      actorRole: RoleName.CHAIRMAN,
      actorClubId: null,
    });

    const result = await service.createDraft(ACTOR_ID, {
      fiscalYearId: FISCAL_YEAR_ID,
      clubId: CLUB_ID,
    });

    assert.equal(result.clubId, CLUB_ID);
    assert.equal(result.createdById, ACTOR_ID);
    assert.equal(result.status, BudgetPlanStatus.DRAFT);
  });

  it('prevents Club Owner from creating for another club', async () => {
    const { service } = createFixture();

    await assert.rejects(
      service.createDraft(ACTOR_ID, {
        fiscalYearId: FISCAL_YEAR_ID,
        clubId: OTHER_CLUB_ID,
      }),
      ForbiddenException,
    );
  });

  it('rejects roles that cannot create budget plans', async () => {
    const { service } = createFixture({ actorRole: RoleName.CONTRIBUTOR });

    await assert.rejects(
      service.createDraft(ACTOR_ID, { fiscalYearId: FISCAL_YEAR_ID }),
      ForbiddenException,
    );
  });

  it('rejects inactive clubs', async () => {
    const { service } = createFixture({ clubStatus: ClubStatus.INACTIVE });

    await assert.rejects(
      service.createDraft(ACTOR_ID, { fiscalYearId: FISCAL_YEAR_ID }),
      BadRequestException,
    );
  });

  it('rejects a fiscal year outside its submission window', async () => {
    const { service } = createFixture({
      submissionDeadlineDate: new Date(Date.now() - 60_000),
    });

    await assert.rejects(
      service.createDraft(ACTOR_ID, { fiscalYearId: FISCAL_YEAR_ID }),
      BadRequestException,
    );
  });

  it('rejects duplicate plans for the same club and fiscal year', async () => {
    const { service } = createFixture({
      existingPlan: { id: PLAN_ID } as BudgetPlan,
    });

    await assert.rejects(
      service.createDraft(ACTOR_ID, { fiscalYearId: FISCAL_YEAR_ID }),
      ConflictException,
    );
  });
});
