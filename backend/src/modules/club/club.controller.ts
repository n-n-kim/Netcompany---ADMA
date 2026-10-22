import { Controller, Get, Param, Query } from '@nestjs/common';
import { ClubListQueryDto } from './dtos/queries/club-list-query.dto';
import { ClubService } from './services/club.service';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('clubs')
export class ClubController {
  constructor(private readonly clubService: ClubService) {}

  @Get('/')
  @Public()
  async getClubList(@Query() query: ClubListQueryDto): Promise<CoreResponse> {
    const data = await this.clubService.getClubList(query);
    return {
      message: 'Get club list successfully',
      data: {
        clubList: data.clubList,
      },
      metadata: {
        lazyLoadPagination: data.lazyPagination,
      },
    };
  }

  @Get('/:id')
  @Public()
  async getClubDetail(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.clubService.getClubById(id);
    return {
      message: 'Get club detail successfully',
      data: {
        club: data,
      },
    };
  }

  @Get('/:id/members')
  async getClubMembers(@Param('id') id: string): Promise<CoreResponse> {
    const data = await this.clubService.getClubMembers(id);
    return {
      message: 'Get club members successfully',
      data: {
        members: data,
      },
    };
  }
}


