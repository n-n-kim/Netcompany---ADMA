import { Controller, Get, Param, Query } from '@nestjs/common';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserListQueryDto } from './dto/queries/user-list-query.dto';
import { UserService } from './services/user.service';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) { }

  @Get('/')
  async getUserList(@Query() query: UserListQueryDto): Promise<CoreResponse> {
    const data = await this.userService.getUserList(query);
    return {
      message: 'Get user list successfully',
      data: {
        userList: data.data,
      },
      metadata: {
        pagination: data.pagination,
      },
    };
  }

  @Get('/:id')
  async getUserDetail(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.userService.getUserById(id);
    return {
      message: 'Get user detail successfully',
      data: {
        user: data,
      },
    };
  }
}

