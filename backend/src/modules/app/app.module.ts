import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdjustmentsModule } from "../adjustments/adjustments.module";
import { AuditModule } from "../audit/audit.module";
import { BudgetCatalogModule } from "../budget-catalog/budget-catalog.module";
import { BudgetPlansModule } from "../budget-plans/budget-plans.module";
import { ClubsModule } from "../clubs/clubs.module";
import { ConfigurationModule } from "../configuration/configuration.module";
import { environmentValidationSchema } from "../../config/environment.validation";
import { createTypeOrmOptions } from "../../config/typeorm.config";
import { EventsModule } from "../events/events.module";
import { ExpensesModule } from "../expenses/expenses.module";
import { HealthModule } from "../health/health.module";
import { IamModule } from "../iam/iam.module";
import { ReportsModule } from "../reports/reports.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: environmentValidationSchema,
      validationOptions: { abortEarly: false },
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createTypeOrmOptions,
    }),
    HealthModule,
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
})
export class AppModule {}
