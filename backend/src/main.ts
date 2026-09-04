import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { EnvConfig } from "./config/env.config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./modules/app/app.module";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get<ConfigService<EnvConfig, true>>(ConfigService);

  app.setGlobalPrefix("api");
  app.enableCors({
    origin: parseCorsOrigins(configService.get("cors.origins", { infer: true })),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  if (configService.get("env", { infer: true }) !== "production") {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("ADMA API")
      .setDescription("After Dark Management Application API")
      .setVersion("0.1.0")
      .addBearerAuth()
      .build();
    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("api/docs", app, swaggerDocument, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(configService.get("port", { infer: true }));
}

function parseCorsOrigins(value: string): string[] | boolean {
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : false;
}

void bootstrap();

