import { ApiProperty } from "@nestjs/swagger";
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

export enum ClubStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

@Entity({ name: "clubs" })
@Index("UQ_clubs_code", ["code"], { unique: true })
@Index("IDX_clubs_status", ["status"])
@Check("CHK_clubs_member_count_nonnegative", '"member_count" >= 0')
export class Club {
  @ApiProperty({ format: "uuid" })
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @ApiProperty({ example: "Badminton Club" })
  @Column({ type: "varchar", length: 120 })
  name!: string;

  @ApiProperty({ example: "BAD" })
  @Column({ type: "varchar", length: 12 })
  code!: string;

  @ApiProperty({
    example: "Competitive and recreational badminton activities",
    nullable: true,
  })
  @Column({ type: "text", nullable: true })
  description!: string | null;

  @ApiProperty({ example: 24, minimum: 0 })
  @Column({ name: "member_count", type: "integer", default: 0 })
  memberCount!: number;

  @ApiProperty({ enum: ClubStatus, example: ClubStatus.ACTIVE })
  @Column({
    type: "enum",
    enum: ClubStatus,
    enumName: "club_status_enum",
    default: ClubStatus.ACTIVE,
  })
  status!: ClubStatus;

  @ApiProperty({ format: "date-time" })
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ApiProperty({ format: "date-time" })
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
