import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { QueryFailedError, Repository } from "typeorm";
import { CreateClubDto } from "./dto/create-club.dto";
import {
  ClubSortBy,
  ListClubsQueryDto,
  SortOrder,
} from "./dto/list-clubs-query.dto";
import { UpdateClubDto } from "./dto/update-club.dto";
import { Club, ClubStatus } from "./entities/club.entity";

export interface PaginatedClubs {
  data: Club[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface PostgresDriverError {
  code?: string;
  constraint?: string;
}

const SORT_COLUMNS: Record<ClubSortBy, string> = {
  [ClubSortBy.NAME]: "club.name",
  [ClubSortBy.CODE]: "club.code",
  [ClubSortBy.STATUS]: "club.status",
  [ClubSortBy.CREATED_AT]: "club.createdAt",
  [ClubSortBy.UPDATED_AT]: "club.updatedAt",
};

@Injectable()
export class ClubsService {
  constructor(
    @InjectRepository(Club)
    private readonly clubRepository: Repository<Club>,
  ) {}

  async findAll(query: ListClubsQueryDto): Promise<PaginatedClubs> {
    const builder = this.clubRepository.createQueryBuilder("club");

    if (query.search) {
      builder.andWhere(
        "(club.name ILIKE :search OR club.code ILIKE :search)",
        { search: `%${query.search}%` },
      );
    }

    if (query.status) {
      builder.andWhere("club.status = :status", { status: query.status });
    }

    const direction = query.sortOrder === SortOrder.DESC ? "DESC" : "ASC";
    builder
      .orderBy(SORT_COLUMNS[query.sortBy], direction)
      .addOrderBy("club.id", "ASC")
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    const [data, total] = await builder.getManyAndCount();

    return {
      data,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async findOne(id: string): Promise<Club> {
    const club = await this.clubRepository.findOne({ where: { id } });
    if (!club) {
      throw new NotFoundException(`Club with id ${id} was not found`);
    }

    return club;
  }

  async create(dto: CreateClubDto): Promise<Club> {
    const name = dto.name.trim();
    const code = dto.code.trim().toUpperCase();
    await this.ensureUnique(name, code);

    const club = this.clubRepository.create({
      name,
      code,
      description: this.normalizeDescription(dto.description),
      memberCount: dto.memberCount ?? 0,
      status: dto.status ?? ClubStatus.ACTIVE,
    });

    try {
      return await this.clubRepository.save(club);
    } catch (error: unknown) {
      this.rethrowPersistenceError(error);
    }
  }

  async update(id: string, dto: UpdateClubDto): Promise<Club> {
    const club = await this.findOne(id);
    const name = dto.name?.trim() ?? club.name;
    const code = dto.code?.trim().toUpperCase() ?? club.code;
    await this.ensureUnique(name, code, id);

    club.name = name;
    club.code = code;
    if (dto.description !== undefined) {
      club.description = this.normalizeDescription(dto.description);
    }
    if (dto.memberCount !== undefined) {
      club.memberCount = dto.memberCount;
    }
    if (dto.status !== undefined) {
      club.status = dto.status;
    }

    try {
      return await this.clubRepository.save(club);
    } catch (error: unknown) {
      this.rethrowPersistenceError(error);
    }
  }

  async updateStatus(id: string, status: ClubStatus): Promise<Club> {
    const club = await this.findOne(id);
    club.status = status;
    return this.clubRepository.save(club);
  }

  private async ensureUnique(
    name: string,
    code: string,
    excludeId?: string,
  ): Promise<void> {
    const builder = this.clubRepository
      .createQueryBuilder("club")
      .where("(LOWER(club.name) = LOWER(:name) OR club.code = :code)", {
        name,
        code,
      });

    if (excludeId) {
      builder.andWhere("club.id != :excludeId", { excludeId });
    }

    const conflicts = await builder.getMany();
    if (conflicts.some((club) => club.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictException("A club with this name already exists");
    }
    if (conflicts.some((club) => club.code === code)) {
      throw new ConflictException("A club with this code already exists");
    }
  }

  private normalizeDescription(value: string | null | undefined): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private rethrowPersistenceError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const driverError = error.driverError as PostgresDriverError;
      if (driverError.code === "23505") {
        const field = driverError.constraint?.toLowerCase().includes("code")
          ? "code"
          : "name";
        throw new ConflictException(`A club with this ${field} already exists`);
      }
    }

    throw error;
  }
}
