import dataSource from "../typeorm.datasource";
import { DEMO_PASSWORD, seedDemo } from "./demo.seed";

async function run(): Promise<void> {
  await dataSource.initialize();

  try {
    const accounts = await seedDemo(dataSource);
    console.table(accounts);
    console.log(`Seeded ${accounts.length} accounts (password: ${DEMO_PASSWORD}).`);
    console.table([
      { club: "BAD", workflow: "Original submission", state: "Pending review" },
      { club: "FBL", workflow: "Original submission", state: "Partially reviewed" },
      { club: "MUS", workflow: "Approved plan adjustment", state: "In review" },
      { club: "PHO", workflow: "Requested changes", state: "Ready to revise and resubmit" },
      { club: "GAM", workflow: "Approved baseline", state: "Ready to create an adjustment" },
    ]);
    console.log("Seeded the complete Budget Approval & Adjustment demo workflow for FY planning.");
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(message);
  process.exitCode = 1;
});
