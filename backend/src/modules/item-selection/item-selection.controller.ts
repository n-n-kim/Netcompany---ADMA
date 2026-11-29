import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Put, Query } from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { ItemSelectionListQueryDto } from './dto/queries/item-selection-list-query.dto';
import { PatchSelectionBodyDto } from './dto/requests/patch-selection-body.dto';
import { ReplaceSelectionsBodyDto } from './dto/requests/replace-selections-body.dto';
import { ItemSelectionService } from './services/item-selection.service';

// ─── Controller / module ────────────────────────────────────────────────────

@Controller('item-selections')
export class ItemSelectionController {
  constructor(private readonly selectionService: ItemSelectionService) {}

  @Get()
  async findAll(@Query() query: ItemSelectionListQueryDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    const result = await this.selectionService.findAll(query, user);
    return {
      message: 'Get item selection list successfully',
      data: { itemSelections: result.data, pagination: result.pagination },
    };
  }

  @Put()
  async replace(@Body() body: ReplaceSelectionsBodyDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Replace item selections successfully',
      data: { itemSelections: await this.selectionService.replace(body, user) },
    };
  }

  /** Uncheck one session of an item. */
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.selectionService.remove(id, user);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PatchSelectionBodyDto,
    @CurrentUser() user: UserPayload,
  ): Promise<CoreResponse> {
    return {
      message: 'Update item selection successfully',
      data: { itemSelection: await this.selectionService.update(id, body, user) },
    };
  }
}
