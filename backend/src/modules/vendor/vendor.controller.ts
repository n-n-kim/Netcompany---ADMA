import { Controller, Get, Param } from '@nestjs/common';
import { VendorService } from './services/vendor.service';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get('event/:eventId')
  async getByEventId(@Param('eventId') eventId: string): Promise<CoreResponse> {
    const data = await this.vendorService.findByEventId(eventId);
    return {
      message: 'Get vendors successfully',
      data: { vendors: data },
    };
  }

  @Get(':id')
  async getById(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.vendorService.findById(id);
    return {
      message: 'Get vendor successfully',
      data: { vendor: data },
    };
  }
}

