import { Controller } from '@nestjs/common';
import { VendorService } from './services/vendor.service';

@Controller('events/:eventId/vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}
}
