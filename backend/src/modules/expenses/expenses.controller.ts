import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CoreResponse } from 'src/common/dto/response/success.response';
import {
  ExpenseCreateDto,
  ExpenseListQueryDto,
  ExpenseRejectDto,
  ExpenseReviewUpdateDto,
  ExpenseUpdateDto,
  ExpenseVersionDto,
} from './dtos/expense-invoice.dto';
import { ExpenseInvoiceStatus } from './enums/expense-invoice-status.enum';
import { ExpensesService, UploadedExpenseFile } from './services/expenses.service';

@ApiTags('expense-invoices')
@Controller('expense-invoices')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'List expense invoices visible to the current user' })
  async list(@Req() request: Request, @Query() query: ExpenseListQueryDto): Promise<CoreResponse> {
    const result = await this.expensesService.list(this.actorId(request), query);
    return {
      message: 'Get expense invoices successfully',
      data: { invoices: result.invoices },
      metadata: result.pagination,
    };
  }

  @Get('summary')
  async summary(
    @Req() request: Request,
    @Query('clubId') clubId?: string,
    @Query('fiscalYearId') fiscalYearId?: string,
  ): Promise<CoreResponse> {
    const summary = await this.expensesService.getSummary(this.actorId(request), clubId, fiscalYearId);
    return { message: 'Get expense summary successfully', data: { summary } };
  }

  @Get('reference-data')
  async referenceData(@Req() request: Request): Promise<CoreResponse> {
    const budgetPlans = await this.expensesService.getReferenceData(this.actorId(request));
    return { message: 'Get expense reference data successfully', data: { budgetPlans } };
  }

  @Get('event-spending-summary')
  async eventSpendingSummary(@Req() request: Request): Promise<CoreResponse> {
    const items = await this.expensesService.getEventSpendingSummary(this.actorId(request));
    return { message: 'Get event spending summary successfully', data: { items } };
  }

  @Get('club-summaries')
  async clubSummaries(
    @Req() request: Request,
    @Query('fiscalYearId') fiscalYearId?: string,
  ): Promise<CoreResponse> {
    const clubs = await this.expensesService.getClubSummaries(this.actorId(request), fiscalYearId);
    return { message: 'Get club expense summaries successfully', data: { clubs } };
  }

  @Get('report')
  async report(@Req() request: Request): Promise<CoreResponse> {
    const report = await this.expensesService.getReport(this.actorId(request));
    return { message: 'Get expense report successfully', data: { report } };
  }

  @Get('clubs/:clubId')
  async clubDetail(
    @Req() request: Request,
    @Param('clubId') clubId: string,
  ): Promise<CoreResponse> {
    const club = await this.expensesService.getClubDetail(this.actorId(request), clubId);
    return { message: 'Get club expense detail successfully', data: { club } };
  }

  @Get('unplanned')
  async unplanned(
    @Req() request: Request,
    @Query('status') status?: ExpenseInvoiceStatus,
  ): Promise<CoreResponse> {
    const items = await this.expensesService.getUnplanned(this.actorId(request), status);
    return { message: 'Get unplanned expenses successfully', data: { items } };
  }

  @Get(':id')
  async getById(@Req() request: Request, @Param('id') id: string): Promise<CoreResponse> {
    const invoice = await this.expensesService.getById(this.actorId(request), id);
    return { message: 'Get expense invoice successfully', data: { invoice } };
  }

  @Post()
  async create(@Req() request: Request, @Body() dto: ExpenseCreateDto): Promise<CoreResponse> {
    const invoice = await this.expensesService.createDraft(this.actorId(request), dto);
    return { message: 'Expense invoice draft created', data: { invoice } };
  }

  @Patch(':id')
  async update(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: ExpenseUpdateDto,
  ): Promise<CoreResponse> {
    const invoice = await this.expensesService.updateDraft(this.actorId(request), id, dto);
    return { message: 'Expense invoice draft saved', data: { invoice } };
  }

  @Post(':id/documents')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async uploadDocument(
    @Req() request: Request,
    @Param('id') id: string,
    @UploadedFile() file?: UploadedExpenseFile,
  ): Promise<CoreResponse> {
    const document = await this.expensesService.addDocument(this.actorId(request), id, file);
    return { message: 'Invoice document uploaded', data: { document } };
  }

  @Delete(':id/documents/:documentId')
  async removeDocument(
    @Req() request: Request,
    @Param('id') id: string,
    @Param('documentId') documentId: string,
  ): Promise<CoreResponse> {
    await this.expensesService.removeDocument(this.actorId(request), id, documentId);
    return { message: 'Invoice document removed', data: null };
  }

  @Get(':id/documents/:documentId')
  @Header('Cache-Control', 'private, max-age=300')
  async downloadDocument(
    @Req() request: Request,
    @Param('id') id: string,
    @Param('documentId') documentId: string,
  ): Promise<StreamableFile> {
    const { document, buffer } = await this.expensesService.getDocument(
      this.actorId(request),
      id,
      documentId,
    );
    return new StreamableFile(buffer, {
      type: document.contentType,
      disposition: `inline; filename="${document.fileName.replace(/["\\]/g, '_')}"`,
    });
  }

  @Post(':id/submit')
  async submit(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: ExpenseVersionDto,
  ): Promise<CoreResponse> {
    const invoice = await this.expensesService.submit(this.actorId(request), id, dto.version);
    return { message: 'Invoice submitted for review', data: { invoice } };
  }

  @Patch(':id/review')
  async saveReview(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: ExpenseReviewUpdateDto,
  ): Promise<CoreResponse> {
    const invoice = await this.expensesService.saveReviewChanges(this.actorId(request), id, dto);
    return { message: 'Review changes saved', data: { invoice } };
  }

  @Post(':id/approve')
  async approve(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: ExpenseVersionDto,
  ): Promise<CoreResponse> {
    const invoice = await this.expensesService.approve(this.actorId(request), id, dto.version);
    return { message: 'Invoice approved and imported into Actual Spending', data: { invoice } };
  }

  @Post(':id/reject')
  async reject(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() dto: ExpenseRejectDto,
  ): Promise<CoreResponse> {
    const invoice = await this.expensesService.reject(this.actorId(request), id, dto.version, dto.reason);
    return { message: 'Invoice rejected', data: { invoice } };
  }

  private actorId(request: Request) {
    const actorId = (request as Request & { user?: { sub?: string } }).user?.sub;
    if (!actorId) throw new UnauthorizedException('Authenticated user not found');
    return actorId;
  }
}
