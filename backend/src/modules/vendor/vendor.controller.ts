import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { VendorService } from './services/vendor.service';
import { VendorListQueryDto } from './dtos/queries/vendor-list-query.dto';
import { CreateVendorBodyDto, PatchVendorBodyDto } from './dtos/requests/vendor-requests.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { UserPayload } from 'src/common/types/user-payload';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { setLocation } from 'src/common/utils/http';

@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get()
  async findAll(@Query() query: VendorListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.vendorService.findAll(query, user);
    return { message: 'Get vendor list successfully', data: { vendors: result.data, pagination: result.pagination } };
  }

  @Post()
  async create(
    @Body() body: CreateVendorBodyDto,
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CoreResponse> {
    const vendor = await this.vendorService.create(body, user);
    setLocation(res, 'vendors', vendor.id);
    return { message: 'Create vendor successfully', data: { vendor } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const vendor = await this.vendorService.findOne(id, user);
    return { message: 'Get vendor successfully', data: { vendor } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchVendorBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    const vendor = await this.vendorService.update(id, body, user);
    return { message: 'Update vendor successfully', data: { vendor } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.vendorService.remove(id, user);
  }
}
