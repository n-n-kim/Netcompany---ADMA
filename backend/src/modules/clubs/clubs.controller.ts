import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { ClubsService } from "./clubs.service";
import { CreateClubDto } from "./dto/request/create-club.dto";
import { ListClubsQueryDto } from "./dto/query/list-clubs-query.dto";
import { UpdateClubStatusDto } from "./dto/request/update-club-status.dto";
import { UpdateClubDto } from "./dto/request/update-club.dto";
import { PaginatedClubsDto } from "./dto/response/paginated-clubs.dto";
import { Club } from "./entities/club.entity";

@ApiTags("clubs")
@Controller("clubs")
export class ClubsController {
  constructor(private readonly clubsService: ClubsService) { }

  @Get()
  @ApiOperation({ summary: "List and search clubs" })
  @ApiOkResponse({ description: "Paginated clubs", type: PaginatedClubsDto })
  findAll(@Query() query: ListClubsQueryDto): Promise<PaginatedClubsDto> {
    return this.clubsService.findAll(query);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get a club by id" })
  @ApiOkResponse({ type: Club })
  @ApiNotFoundResponse({ description: "Club not found" })
  findOne(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
  ): Promise<Club> {
    return this.clubsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: "Create a club" })
  @ApiCreatedResponse({ type: Club })
  @ApiConflictResponse({ description: "Club name or code already exists" })
  create(@Body() dto: CreateClubDto): Promise<Club> {
    return this.clubsService.create(dto);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a club" })
  @ApiOkResponse({ type: Club })
  @ApiNotFoundResponse({ description: "Club not found" })
  @ApiConflictResponse({ description: "Club name or code already exists" })
  update(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: UpdateClubDto,
  ): Promise<Club> {
    return this.clubsService.update(id, dto);
  }

  @Patch(":id/status")
  @ApiOperation({ summary: "Activate or deactivate a club" })
  @ApiOkResponse({ type: Club })
  @ApiNotFoundResponse({ description: "Club not found" })
  updateStatus(
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
    @Body() dto: UpdateClubStatusDto,
  ): Promise<Club> {
    return this.clubsService.updateStatus(id, dto.status);
  }
}
