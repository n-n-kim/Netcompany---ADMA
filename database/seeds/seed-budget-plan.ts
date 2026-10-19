import "dotenv/config";
import dataSource from "../typeorm.datasource";

async function main() {
  await dataSource.initialize();
  console.log("Database connected!");

  try {
    // 1. Check user
    const users = await dataSource.query(`SELECT id, email FROM "user" LIMIT 10;`);
    console.log("Users:", users);

    // 2. Check club
    const clubId = "38e7102c-6d55-4fb1-8926-4dd213c5e49b";
    const club = await dataSource.query(`SELECT id, name FROM "club" WHERE id = $1;`, [clubId]);
    console.log("Club:", club);

    // 3. Check fiscal year
    const fyId = "8fcbd9ee-6842-4422-b95b-1664d33df81a";
    const fy = await dataSource.query(`SELECT * FROM "fiscal_year" WHERE id = $1;`, [fyId]);
    console.log("Fiscal Year:", fy);

    if (users.length === 0) {
      console.error("No user found in user table! Need a user for created_by.");
      return;
    }

    const createdBy = users[0].id;

    // Check if budget plan already exists
    const existingPlan = await dataSource.query(
      `SELECT * FROM budget_plan WHERE club_id = $1 AND fiscal_year_id = $2;`,
      [clubId, fyId]
    );

    let planId: string;
    if (existingPlan.length > 0) {
      console.log("Budget plan already exists:", existingPlan[0]);
      planId = existingPlan[0].id;
    } else {
      const planResult = await dataSource.query(
        `INSERT INTO budget_plan (club_id, fiscal_year_id, owner_id, status, created_by)
         VALUES ($1, $2, $3, 'DRAFT', $4)
         RETURNING *;`,
        [clubId, fyId, createdBy, createdBy]
      );
      console.log("Created budget plan:", planResult[0]);
      planId = planResult[0].id;
    }

    // Check if draft version already exists
    const existingVersion = await dataSource.query(
      `SELECT * FROM budget_plan_version WHERE budget_plan_id = $1 AND status = 'DRAFT';`,
      [planId]
    );

    if (existingVersion.length > 0) {
      console.log("Draft version already exists:", existingVersion[0]);
    } else {
      const versionResult = await dataSource.query(
        `INSERT INTO budget_plan_version (budget_plan_id, status)
         VALUES ($1, 'DRAFT')
         RETURNING *;`,
        [planId]
      );
      console.log("Created draft budget plan version:", versionResult[0]);
    }

    console.log("SEEDING COMPLETED SUCCESSFULLY!");
  } catch (error) {
    console.error("Error running seed script:", error);
  } finally {
    await dataSource.destroy();
  }
}

main();
