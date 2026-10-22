import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { AnnualPurchaseItemService } from './services/annual-purchase-item.service';
import {
  CreateAnnualPurchaseDto,
  PatchAnnualPurchaseDto,
} from './dtos/requests/annual-purchase-requests.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller()
export class AnnualPurchaseItemController {
  constructor(private readonly service: AnnualPurchaseItemService) {}

  @Get('budget-plan-versions/:versionId/annual-purchase-items')
  async getAnnualPurchases(
    @Param('versionId') versionId: string,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.service.getAnnualPurchasesByVersion(versionId, user);
    return {
      message: 'Get annual purchase items successfully',
      data,
    };
  }

  @Post('budget-plan-versions/:versionId/annual-purchase-items')
  @HttpCode(HttpStatus.CREATED)
  async createAnnualPurchase(
    @Param('versionId') versionId: string,
    @Body() dto: CreateAnnualPurchaseDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.service.createAnnualPurchase(versionId, dto, user);
    return {
      message: 'Create annual purchase item successfully',
      data: { item: data },
    };
  }

  @Patch('annual-purchase-items/:itemId')
  async patchAnnualPurchase(
    @Param('itemId') itemId: string,
    @Body() dto: PatchAnnualPurchaseDto,
    @Req() req: Request,
  ): Promise<CoreResponse> {
    const user = (req as any).user;
    const data = await this.service.patchAnnualPurchase(itemId, dto, user);
    return {
      message: 'Patch annual purchase item successfully',
      data: { item: data },
    };
  }

  @Delete('annual-purchase-items/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAnnualPurchase(
    @Param('itemId') itemId: string,
    @Req() req: Request,
  ): Promise<void> {
    const user = (req as any).user;
    await this.service.deleteAnnualPurchase(itemId, user);
  }
}

