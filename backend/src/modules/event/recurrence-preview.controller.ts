import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { RecurrencePreviewService } from './services/recurrence-preview.service';
import { PreviewRecurrenceBodyDto } from './dtos/requests/preview-recurrence.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';

@Controller('recurrence-previews')
export class RecurrencePreviewController {
  constructor(private readonly previewService: RecurrencePreviewService) {}

  /** Không ghi DB; chỉ cần đăng nhập. */
  @Post()
  @HttpCode(200)
  async preview(@Body() body: PreviewRecurrenceBodyDto): Promise<CoreResponse> {
    const recurrencePreview = await this.previewService.preview(body);
    return { message: 'Preview recurrence successfully', data: { recurrencePreview } };
  }
}
