import { Controller, Get, Query, Post, Body, Patch, Param, ParseUUIDPipe, Delete, HttpCode } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { AnnualListQueryDto } from './dto/queries/annual-list-query.dto';
import { CreateAnnualBodyDto } from './dto/requests/create-annual-body.dto';
import { PatchAnnualBodyDto } from './dto/requests/patch-annual-body.dto';
import { AnnualPurchaseItemService } from './services/annual-purchase-item.service';

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('annual-purchase-items')
export class AnnualPurchaseItemController {
  constructor(private readonly annualService: AnnualPurchaseItemService) {}

  @Get()
  async findAll(@Query() query: AnnualListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.annualService.findAll(query, user);
    return {
      message: 'Get annual purchase item list successfully',
      data: { annualPurchaseItems: result.data, pagination: result.pagination },
    };
  }

  @Post()
  async create(@Body() body: CreateAnnualBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Create annual purchase item successfully',
      data: { annualPurchaseItem: await this.annualService.create(body, user) },
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchAnnualBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update annual purchase item successfully',
      data: { annualPurchaseItem: await this.annualService.update(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.annualService.remove(id, user);
  }
}
