import { z } from "zod";

export interface EnvConfig {
  readonly env: string;
  readonly port: number;
  readonly db: {
    readonly url: string;
    readonly ssl: boolean;
    readonly logging: boolean;
  };
  readonly cors: {
    readonly origins: string;
  };
  readonly jwt: {
    readonly secret: string;
    readonly expiresIn: string;
    readonly refreshExpiresIn: string;
  };
  readonly google: { readonly clientId: string | null };
}

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.string().transform(Number).default(3001),
  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z.preprocess((val) => val === "true" || val === true, z.boolean()),
  DATABASE_LOGGING: z.preprocess((val) => val === "true" || val === true, z.boolean()),
  CORS_ORIGINS: z.string(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
});

export function validate(config: Record<string, unknown>) {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    console.error("❌ Environment validation failed:", result.error.format());
    throw new Error("Invalid environment configuration");
  }

  for (const key of Object.keys(result.data)) {
    process.env[key] = String((result.data as any)[key]);
  }

  return result.data;
}

export const envConfig = (): EnvConfig => ({
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 3001,
  db: {
    url: process.env.DATABASE_URL || "postgresql://adma:adma_dev_password@localhost:5432/adma",
    ssl: process.env.DATABASE_SSL === "true",
    logging: process.env.DATABASE_LOGGING === "true",
  },
  cors: {
    origins: process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:8443",
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'default_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },
  google: { clientId: process.env.GOOGLE_CLIENT_ID || null },
});

