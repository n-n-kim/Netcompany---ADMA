import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { z } from 'zod';
import { hashPassword } from '../modules/iam/password';
import { APP_ROLES } from '../modules/iam/entities/user.entity';

// Explicit provisioning: never creates default passwords or modifies existing users.
async function run() {
  const result = z.object({
    DATABASE_URL: z.string().url(),
    ADMA_USER_EMAIL: z.string().trim().toLowerCase().email().max(254),
    ADMA_USER_NAME: z.string().trim().min(1).max(120),
    ADMA_USER_PASSWORD: z.string().min(1).max(128).optional(),
    ADMA_USER_ROLE: z.enum(APP_ROLES).default('contributor'),
    ADMA_USER_CLUB_ID: z.string().uuid().optional(),
    ADMA_USER_GOOGLE_SUB: z.string().min(1).max(255).optional(),
  }).safeParse(process.env);
  if (!result.success) {
    console.error('Invalid provisioning configuration:', result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '));
    process.exitCode = 1;
    return;
  }
  const input = result.data;
  const passwordHash = input.ADMA_USER_PASSWORD ? await hashPassword(input.ADMA_USER_PASSWORD) : null;
  const dataSource = new DataSource({ type: 'postgres', url: input.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false });
  await dataSource.initialize();
  try {
    const rows = await dataSource.query(`INSERT INTO users (email, name, password_hash, role, club_id, google_subject)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (email) DO NOTHING RETURNING id`,
      [input.ADMA_USER_EMAIL, input.ADMA_USER_NAME, passwordHash, input.ADMA_USER_ROLE, input.ADMA_USER_CLUB_ID ?? null, input.ADMA_USER_GOOGLE_SUB ?? null]);
    console.log(rows.length ? `Created ADMA account: ${input.ADMA_USER_EMAIL}` : 'Account already exists; no changes made.');
  } finally { await dataSource.destroy(); }
}

void run().catch(() => { console.error('Could not create account. Check database connectivity, migrations, club ID and Google identity uniqueness.'); process.exitCode = 1; });
