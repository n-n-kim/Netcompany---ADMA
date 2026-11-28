import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { VendorListQueryDto } from './dto/queries/vendor-list-query.dto';
import { CreateVendorBodyDto } from './dto/requests/create-vendor-body.dto';
import { PatchVendorBodyDto } from './dto/requests/patch-vendor-body.dto';
import { VendorService } from './services/vendor.service';

@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get()
  async findAll(@Query() query: VendorListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.vendorService.findAll(query, user);
    return { message: 'Get vendor list successfully', data: { vendors: result.data, pagination: result.pagination } };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get vendor successfully', data: { vendor: await this.vendorService.findOne(id, user) } };
  }

  @Post()
  async create(@Body() body: CreateVendorBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create vendor successfully', data: { vendor: await this.vendorService.create(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchVendorBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Update vendor successfully', data: { vendor: await this.vendorService.update(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.vendorService.remove(id, user);
  }
}
