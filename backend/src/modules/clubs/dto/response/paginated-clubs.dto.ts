import { ApiProperty } from "@nestjs/swagger";
import { Club } from "../../entities/club.entity";

export class PaginatedClubsMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 100 })
  total!: number;

  @ApiProperty({ example: 10 })
  totalPages!: number;
}

export class PaginatedClubsDto {
  @ApiProperty({ type: [Club] })
  data!: Club[];

  @ApiProperty({ type: PaginatedClubsMetaDto })
  meta!: PaginatedClubsMetaDto;
}
