import { Transform, type TransformFnParams } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ClubStatus } from "../entities/club.entity";

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === "string" ? value.trim() : value;
}

function normalizeCode({ value }: TransformFnParams): unknown {
  return typeof value === "string" ? value.trim().toUpperCase() : value;
}

export class CreateClubDto {
  @ApiProperty({ example: "Badminton Club", minLength: 2, maxLength: 120 })
  @Transform(trimString)
  @IsString()
  @Length(2, 120)
  name!: string;

  @ApiProperty({ example: "BAD", minLength: 2, maxLength: 12 })
  @Transform(normalizeCode)
  @IsString()
  @Length(2, 12)
  @Matches(/^[A-Z0-9_-]+$/, {
    message: "code can contain only letters, numbers, underscores, and hyphens",
  })
  code!: string;

  @ApiPropertyOptional({ maxLength: 1_000, nullable: true })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1_000)
  description?: string | null;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  memberCount?: number;

  @ApiPropertyOptional({ enum: ClubStatus, default: ClubStatus.ACTIVE })
  @IsOptional()
  @IsEnum(ClubStatus)
  status?: ClubStatus;
}
