import { ConfigService } from "@nestjs/config";
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
import type { EnvConfig } from "./env.config";

export function createTypeOrmOptions(
  configService: ConfigService<EnvConfig, true>,
): TypeOrmModuleOptions {
  const useSsl = configService.get("db.ssl", { infer: true });

  return {
    type: "postgres",
    url: configService.get("db.url", { infer: true }),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    autoLoadEntities: true,
    synchronize: false,
    migrationsRun: false,
    logging: configService.get("db.logging", { infer: true }),
    retryAttempts: 5,
    retryDelay: 3_000,
  };
}

