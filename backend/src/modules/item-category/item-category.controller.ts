import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { ItemCategoryListQueryDto } from './dto/queries/item-category-list-query.dto';
import { CreateItemCategoryBodyDto } from './dto/requests/create-item-category-body.dto';
import { PatchItemCategoryBodyDto } from './dto/requests/patch-item-category-body.dto';
import { ItemCategoryService } from './services/item-category.service';

@Controller('item-categories')
export class ItemCategoryController {
  constructor(private readonly categoryService: ItemCategoryService) {}

  @Get()
  async findAll(@Query() query: ItemCategoryListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.categoryService.findAll(query, user);
    return {
      message: 'Get item category list successfully',
      data: { itemCategories: result.data, pagination: result.pagination },
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get item category successfully', data: { itemCategory: await this.categoryService.findOne(id, user) } };
  }

  @Post()
  async create(@Body() body: CreateItemCategoryBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create item category successfully', data: { itemCategory: await this.categoryService.create(body, user) } };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchItemCategoryBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update item category successfully',
      data: { itemCategory: await this.categoryService.update(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.categoryService.remove(id, user);
  }
}
