import 'dotenv/config';
import { CreateBudgetPlanTables1725380000000 } from './migrations/1725380000000-CreateBudgetPlanTables';
import datasource from './typeorm.datasource';

async function run() {
  await datasource.initialize();
  console.log('✅ Connected to database');
  const queryRunner = datasource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  try {
    const migration = new CreateBudgetPlanTables1725380000000();
    console.log('🚀 Running migration: CreateBudgetPlanTables1725380000000...');
    await migration.up(queryRunner);
    await queryRunner.commitTransaction();
    console.log('🎉 Migration applied successfully!');
  } catch (err) {
    await queryRunner.rollbackTransaction();
    console.error('❌ Migration failed:', err);
    process.exit(1);
  } finally {
    await queryRunner.release();
    await datasource.destroy();
  }
}

run().catch(console.error);
