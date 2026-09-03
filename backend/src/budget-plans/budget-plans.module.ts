import { Module } from "@nestjs/common";
import { BudgetPlansController } from "./budget-plans.controller";

@Module({ controllers: [BudgetPlansController] })
export class BudgetPlansModule {}
