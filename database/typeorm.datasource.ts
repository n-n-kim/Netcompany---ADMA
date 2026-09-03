import "dotenv/config";
import { join } from "node:path";
import { DataSource } from "typeorm";

const databaseUrl =
  process.env.DATABASE_URL ??
  "postgresql://adma:adma_dev_password@localhost:5432/adma";
const useSsl = process.env.DATABASE_SSL?.toLowerCase() === "true";

export default new DataSource({
  type: "postgres",
  url: databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  entities: [],
  migrations: [join(__dirname, "migrations", "*.{ts,js}")],
  synchronize: false,
  logging: process.env.DATABASE_LOGGING?.toLowerCase() === "true",
});
