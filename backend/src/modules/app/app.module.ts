import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdjustmentsModule } from "../adjustments/adjustments.module";
import { AuditModule } from "../audit/audit.module";
import { BudgetCatalogModule } from "../budget-catalog/budget-catalog.module";
import { BudgetPlansModule } from "../budget-plans/budget-plans.module";
import { ClubsModule } from "../clubs/clubs.module";
import { ConfigurationModule } from "../configuration/configuration.module";
import { envConfig, validate } from "../../config/env.config";
import { createTypeOrmOptions } from "../../config/typeorm.config";
import { EventsModule } from "../events/events.module";
import { ExpensesModule } from "../expenses/expenses.module";
import { HealthModule } from "../health/health.module";
import { IamModule } from "../iam/iam.module";
import { ReportsModule } from "../reports/reports.module";
import { APP_GUARD, APP_PIPE } from "@nestjs/core";
import { JwtAccessGuard } from "src/common/guards/jwt-access.guard";
import { ZodValidationPipe } from "src/common/pipes/validation.pipe";
import { FiscalYearModule } from "../fiscal-year/fiscal-year.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [envConfig],
      validate,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    HealthModule,
    FiscalYearModule,
    ClubsModule,
    IamModule,
    ConfigurationModule,
    BudgetCatalogModule,
    BudgetPlansModule,
    AdjustmentsModule,
    EventsModule,
    ExpensesModule,
    ReportsModule,
    AuditModule,
    
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAccessGuard
    },
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe
    }
  ]
})
export class AppModule {}

