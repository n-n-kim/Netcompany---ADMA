import { ApiProperty } from "@nestjs/swagger";
import { IsEnum } from "class-validator";
import { ClubStatus } from "../entities/club.entity";

export class UpdateClubStatusDto {
  @ApiProperty({ enum: ClubStatus })
  @IsEnum(ClubStatus)
  status!: ClubStatus;
}
