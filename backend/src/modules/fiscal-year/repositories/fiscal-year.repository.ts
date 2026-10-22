import { BaseRepository } from "src/common/repository/base.repository";
import { FiscalYear } from "../entities/fiscal-year.entity";
import { LessThan, ILike } from "typeorm";
import { Injectable } from "@nestjs/common";

@Injectable()
export class FiscalYearRepository extends BaseRepository<FiscalYear> {

  async getListWithLazyLoad({
    limit = 10,
    year,
    search,
  }: {
    limit?: number;
    year?: number;
    search?: string;
  }) {
    const where: any = {};

    if (year) {
      where.year = LessThan(year);
    }

    if(search){
      const searchInt = Number(search);
      where.year = searchInt ?? undefined;
    }

    const fiscalYearList = await this.find({
      where,
      order: { year: 'DESC' },
      take: limit,
    });

    return fiscalYearList;
  }
}
