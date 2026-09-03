import dataSource from "../typeorm.datasource";
import { seedClubs } from "./club.seed";

async function run(): Promise<void> {
  await dataSource.initialize();

  try {
    const count = await seedClubs(dataSource);
    console.log(`Seeded ${count} ADMA clubs.`);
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
