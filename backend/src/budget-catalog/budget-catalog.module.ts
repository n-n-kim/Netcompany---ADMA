import { Module } from "@nestjs/common";
import { BudgetCatalogController } from "./budget-catalog.controller";

@Module({ controllers: [BudgetCatalogController] })
export class BudgetCatalogModule {}
