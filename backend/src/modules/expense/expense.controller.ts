import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { ExpenseDashboardDto } from './dto/queries/expense-dashboard.dto';
import { ExpenseInvoiceListDto } from './dto/queries/expense-invoice-list.dto';
import { CreateExpenseDto } from './dto/requests/create-expense.dto';
import { RejectExpenseDto } from './dto/requests/reject-expense.dto';
import { UpdateExpenseDto } from './dto/requests/update-expense.dto';
import { ExpenseService } from './services/expense.service';

@Controller('expense-invoices')
export class ExpenseInvoiceController {
  constructor(private readonly service: ExpenseService) {}
  @Get() async list(@Query() query: ExpenseInvoiceListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get expense invoices successfully', data: { invoices: result.data, pagination: result.pagination } };
  }
  @Get(':id') async one(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get expense invoice successfully', data: { invoice: await this.service.findOne(id, user), items: await this.service.items(id, user), history: await this.service.history(id, user) } };
  }
  @Post() async create(@Body() body: CreateExpenseDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create expense invoice successfully', data: { invoice: await this.service.create(body, user) } };
  }
  @Patch(':id') async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateExpenseDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update expense invoice successfully', data: { invoice: await this.service.update(id, body, user) } };
  }
  @Post(':id/submit') async submit(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Submit expense invoice successfully', data: { invoice: await this.service.submit(id, user) } };
  }
  @Post(':id/approve') async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Approve expense invoice successfully', data: { invoice: await this.service.approve(id, user) } };
  }
  @Post(':id/reject') async reject(@Param('id', ParseUUIDPipe) id: string, @Body() body: RejectExpenseDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Reject expense invoice successfully', data: { invoice: await this.service.reject(id, body.reason, user) } };
  }
}

@Controller('expense-dashboard')
export class ExpenseDashboardController {
  constructor(private readonly service: ExpenseService) {}
  @Get() async dashboard(@Query() query: ExpenseDashboardDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get expense dashboard successfully', data: { dashboard: await this.service.dashboard(query.budgetPlanId, user) } };
  }
}

@Controller('expense-reference')
export class ExpenseReferenceController {
  constructor(private readonly service: ExpenseService) {}
  @Get(':budgetPlanId') async reference(@Param('budgetPlanId', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get approved expense reference successfully', data: { reference: await this.service.reference(id, user) } };
  }
}

