import { Controller, Get, Param, Query } from '@nestjs/common';
import { UserListQueryDto } from './dtos/queries/user-list-query.dto';
import { UserService } from './services/user.service';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('/')
  @Public()
  async getUserList(@Query() query: UserListQueryDto): Promise<CoreResponse> {
    const data = await this.userService.getUserList(query);
    return {
      message: 'Get user list successfully',
      data: {
        userList: data.userList,
      },
      metadata: {
        lazyLoadPagination: data.lazyPagination,
      },
    };
  }

  @Get('/:id')
  @Public()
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
