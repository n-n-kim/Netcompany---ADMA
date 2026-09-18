import { Controller, Get, Patch, Query } from "@nestjs/common";
import { FiscalYearListQueryDto } from "./dtos/queries/fiscal-year-list-query.dto";
import { FiscalYearService } from "./services/fiscal-year.service";
import { CoreResponse } from "src/common/dto/response/success.response";
import { Public } from "src/common/decorators/public.decorator";

@Controller('fiscal-years')
export class FiscalYearController {
  constructor(private readonly fiscalYearService: FiscalYearService) { }

  @Get('/')
  @Public()
  async getFiscalYearList(@Query() query: FiscalYearListQueryDto): Promise<CoreResponse> {
    const data = await this.fiscalYearService.getFiscalYearList(query);
    return {
      message: 'Get fiscal year list successfully',
      data: {
        fiscalYearList: data.fiscalYearList
      },
      metadata: {
        lazyLoadPagination: data.lazyPagination
      }
    };
  }

  @Get('/{id}')
  getFiscalYearDetail() {

  }

  @Patch('/{id}')
  updateFiscalYearDetail() {

  }


}