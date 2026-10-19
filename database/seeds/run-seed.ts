import dataSource from "../typeorm.datasource";
import { seedClubs } from "./club.seed";
import { seedCoreReferenceData } from './core-reference.seed';
import { seedExpenseReferenceData } from './expense-reference.seed';

async function run(): Promise<void> {
  await dataSource.initialize();

  try {
    const count = await seedClubs(dataSource);
    console.log(`Seeded ${count} ADMA clubs.`);
    const referenceCount = await seedCoreReferenceData(dataSource);
    console.log(
      `Seeded ${referenceCount.users} users and ${referenceCount.fiscalYears} fiscal years.`,
    );
    await seedExpenseReferenceData(dataSource);
    console.log('Seeded the approved FY 2026 expense reference plan.');
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(message);
  process.exitCode = 1;
});
