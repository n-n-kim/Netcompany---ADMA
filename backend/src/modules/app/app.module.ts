import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { envConfig, validate } from "../../config/env.config";
import { createTypeOrmOptions } from "../../config/typeorm.config";
import { HealthModule } from "../health/health.module";
import { APP_GUARD, APP_PIPE } from "@nestjs/core";
import { JwtAccessGuard } from "src/common/guards/jwt-access.guard";
import { ZodValidationPipe } from "src/common/pipes/validation.pipe";
import { FiscalYearModule } from "../fiscal-year/fiscal-year.module";
import { UserModule } from "../user/user.module";
import { ClubModule } from "../club/club.module";
import { AuthModule } from "../auth/auth.module";
import { BudgetPlanModule } from "../budget-plan/budget-plan.module";
import { AgendaItemModule } from "../agenda-item/agenda-item.module";
import { VendorModule } from "../vendor/vendor.module";
import { EventModule } from "../event/event.module";
import { AnnualPurchaseItemModule } from "../annual-purchase/annual-purchase-item.module";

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
    AuthModule,
    UserModule,
    ClubModule,
    BudgetPlanModule,
    AgendaItemModule,
    VendorModule,
    EventModule,
    AnnualPurchaseItemModule,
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
export class AppModule { }


