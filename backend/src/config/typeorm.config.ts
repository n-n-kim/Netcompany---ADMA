import { ConfigService } from "@nestjs/config";
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";

export function createTypeOrmOptions(
  configService: ConfigService,
): TypeOrmModuleOptions {
  const useSsl = configService.get<boolean>("DATABASE_SSL", false);

  return {
    type: "postgres",
    url: configService.getOrThrow<string>("DATABASE_URL"),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    autoLoadEntities: true,
    synchronize: false,
    migrationsRun: false,
    logging: configService.get<boolean>("DATABASE_LOGGING", false),
    retryAttempts: 5,
    retryDelay: 3_000,
  };
}
