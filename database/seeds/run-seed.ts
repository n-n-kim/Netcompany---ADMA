import dataSource from "../typeorm.datasource";
import { DEMO_PASSWORD, seedDemo } from "./demo.seed";

async function run(): Promise<void> {
  await dataSource.initialize();

  try {
    const accounts = await seedDemo(dataSource);
    console.table(accounts);
    console.log(`Seeded ${accounts.length} accounts (password: ${DEMO_PASSWORD}).`);
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(message);
  process.exitCode = 1;
});
