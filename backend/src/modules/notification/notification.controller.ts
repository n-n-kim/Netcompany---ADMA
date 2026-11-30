import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { NotificationListQueryDto } from './dto/queries/notification-list-query.dto';
import { PatchNotificationBodyDto } from './dto/requests/patch-notification-body.dto';
import { NotificationService } from './services/notification.service';

/** The caller's own notifications. */
@Controller('notifications')
export class NotificationController {
  constructor(private readonly service: NotificationService) {}

  @Get()
  async findAll(@Query() query: NotificationListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.service.findAll(query, user);
    return { message: 'Get notification list successfully', data: { notifications: result.data, pagination: result.pagination } };
  }

  /** Mark every unread notification as read. */
  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() user: UserPayload): Promise<void> {
    await this.service.markAllRead(user);
  }

  @Patch(':id')
  async patch(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchNotificationBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return { message: 'Notification updated', data: { notification: await this.service.markRead(id, body.read, user) } };
  }
}
