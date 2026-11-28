import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Permissions } from 'src/common/decorators/permissions.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Permission } from 'src/common/permissions/permission.enum';
import { UserPayload } from 'src/common/types/user-payload';
import { AdminUserListDto } from './dto/queries/admin-user-list.dto';
import { UpdateAdminUserDto } from './dto/requests/update-admin-user.dto';
import { AdminService } from './services/admin.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  @Permissions(Permission.USER_READ)
  async users(@Query() query: AdminUserListDto): Promise<CoreResponse> {
    const result = await this.admin.listUsers(query);
    return { message: 'Get managed users successfully', data: { users: result.users }, metadata: { pagination: result.pagination } };
  }

  @Patch('users/:id')
  @Permissions(Permission.USER_MANAGE)
  async updateUser(@Param('id') id: string, @Body() body: UpdateAdminUserDto, @CurrentUser() actor: UserPayload): Promise<CoreResponse> {
    return { message: 'Update user successfully', data: { user: await this.admin.updateUser(id, body, actor) } };
  }

  @Get('permissions')
  @Permissions(Permission.SYSTEM_CONFIG_READ)
  permissions(): CoreResponse {
    return { message: 'Get permission matrix successfully', data: { roles: this.admin.permissionMatrix() } };
  }

  @Get('configuration')
  @Permissions(Permission.SYSTEM_CONFIG_READ)
  configuration(): CoreResponse {
    return { message: 'Get system configuration successfully', data: { configuration: this.admin.configuration() } };
  }
}
