import { BaseEntity } from "src/common/entities/base.entity";
import { Column, Entity } from "typeorm";
import { FiscalYearStatus } from "../enums/fiscal-year-status.enum";

@Entity("fiscal_year")
export class FiscalYear extends BaseEntity {


  @Column({
    type: "int",
    name: "year"
  })
  year: number

  @Column({ type: "timestamptz", name: "submission_open_date" })
  submissionOpenDate: Date;

  @Column({ type: "timestamptz", name: "submission_deadline_date" })
  submissionDeadlineDate: Date;

  @Column({ type: 'varchar', name: "status" })
  status: FiscalYearStatus;

  @Column({ 
    type: 'bigint', 
    name: 'target_budget_pool',
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value)
    }
  })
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
