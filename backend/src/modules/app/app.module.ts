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
import { PlanAccessModule } from "src/common/access/plan-access.module";
import { BudgetPlanModule } from "../budget-plan/budget-plan.module";
import { VendorModule } from "../vendor/vendor.module";
import { ItemCategoryModule } from "../item-category/item-category.module";
import { EventModule } from "../event/event.module";
import { OccurrenceModule } from "../occurrence/occurrence.module";
import { AgendaItemModule } from "../agenda-item/agenda-item.module";
import { AssignmentModule } from "../assignment/assignment.module";
import { EventVendorModule } from "../event-vendor/event-vendor.module";
import { EventOperationModule } from "../event-operation/event-operation.module";
import { SessionWorkspaceModule } from "../session-workspace/session-workspace.module";
import { ItemModule } from "../item/item.module";
import { ItemSelectionModule } from "../item-selection/item-selection.module";
import { AnnualPurchaseItemModule } from "../annual-purchase/annual-purchase-item.module";
import { ReviewModule } from "../review/review.module";
import { JobsModule } from "../jobs/jobs.module";
import { ExpenseModule } from "../expense/expense.module";
import { ReportsModule } from "../reports/reports.module";
import { PermissionsGuard } from "src/common/guards/permissions.guard";
import { AdminModule } from "../admin/admin.module";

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
    PlanAccessModule,
    BudgetPlanModule,
    VendorModule,
    ItemCategoryModule,
    EventModule,
    OccurrenceModule,
    AgendaItemModule,
    AssignmentModule,
    EventVendorModule,
    EventOperationModule,
    SessionWorkspaceModule,
    ItemModule,
    ItemSelectionModule,
    AnnualPurchaseItemModule,
    ReviewModule,
    JobsModule,
    ExpenseModule,
    ReportsModule,
    AdminModule,
  ],

  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAccessGuard
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe
    }
  ]
})
export class AppModule { }


