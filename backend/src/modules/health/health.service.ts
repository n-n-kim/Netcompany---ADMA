import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { EnvConfig } from "../../config/env.config";
import { DataSource } from "typeorm";

export interface HealthResponse {
  status: "ok";
  service: "adma-api";
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database?: "up";
}

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService<EnvConfig, true>,
  ) {}

  getLiveness(): HealthResponse {
    // các api private bị truy cập khi ng dùng ch login
    // throw new UnauthorizedException();
    // ch đc phân quyền 
    // throw new ForbiddenException();
    // frontend gửi lên payload lên ko đúng định dạng be mong muốn -> 400, password ko match
    // throw new BadRequestException();
    // vào 1 api mà mình k định nghĩa, th2: query db ko có data
    // throw new NotFoundException();
    // tạo, edit hàng nào trong bảng mà đi trái br: email trong hệ thống unique, 2 tạo trùng email
    // throw new ConflictException();
    return this.createResponse();
  }

  async getReadiness(): Promise<HealthResponse> {
    try {
      await this.dataSource.query("SELECT 1");
      return { ...this.createResponse(), database: "up" };
    } catch {
      throw new ServiceUnavailableException({
        status: "error",
        service: "adma-api",
        database: "down",
        timestamp: new Date().toISOString(),
      });
    }
  }

  private createResponse(): HealthResponse {
    return {
      status: "ok",
      service: "adma-api",
      environment: this.configService.get("env", { infer: true }),
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}

