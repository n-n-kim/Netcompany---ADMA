import { BaseEntity } from "src/common/entities/base.entity";
import { Column, Entity } from "typeorm";
import { FiscalYearStatus } from "../enums/fiscal-year-status.enum";

@Entity("problem")
export class FiscalYear extends BaseEntity {
  @Column({ type: "varchar" })
  title: string;

  @Column({
    type: "int",
    name: "year"
  })
  year: number

  @Column({ type: "timestamptz", name: "submission_date" })
  submissionOpenDate: Date;

  @Column({ type: "timestamptz", name: "submission_date" })
  submissionDeadlineDate: Date;

  @Column({ type: "timestamptz", name: "submission_date" })
  submissionDate: Date;

  @Column({ type: 'varchar', name: "status" })
  status: FiscalYearStatus;

  @Column({type: 'int', name: 'target_budget_pool' })
  targetBudgetPool: number

  @Column({
    type: 'timestamptz',
    name: 'started_date'
  })
  startedDate: Date
  @Column({
    type: 'timestamptz',
    name: 'ended_date'
  })
  endedDate: Date
}
