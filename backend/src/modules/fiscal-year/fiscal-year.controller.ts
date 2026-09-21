import { Controller, Get, Patch, Post, Query, Param, Body } from "@nestjs/common";
import { FiscalYearListQueryDto } from "./dtos/queries/fiscal-year-list-query.dto";
import { FiscalYearUpdateDto } from "./dtos/requests/fiscal-year-update.dto";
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

  @Get('/:id')
  @Public()
  async getFiscalYearDetail(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.fiscalYearService.getFiscalYearById(id);
    return {
      message: 'Get fiscal year detail successfully',
      data: {
        fiscalYear: data
      }
    };
  }

  @Patch('/:id')
  async updateFiscalYear(
    @Param('id') id: string,
    @Body() dto: FiscalYearUpdateDto
  ): Promise<CoreResponse> {
    const data = await this.fiscalYearService.updateFiscalYear(id, dto);
    return {
      message: 'Update fiscal year successfully',
      data: {
        fiscalYear: data
      }
    };
  }

  @Post('/:id/statuses/publish')
  async publishFiscalYear(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.fiscalYearService.publishFiscalYear(id);
    return {
      message: 'Publish fiscal year successfully',
      data: {
        fiscalYear: data
      }
    };
  }

  @Patch('/:id/statuses/draft')
  async saveDraftFiscalYear(
    @Param('id') id: string,
    @Body() dto: FiscalYearUpdateDto
  ): Promise<CoreResponse> {
    const data = await this.fiscalYearService.saveDraftFiscalYear(id, dto);
    return {
      message: 'Save draft fiscal year successfully',
      data: {
        fiscalYear: data
      }
    };
  }
}