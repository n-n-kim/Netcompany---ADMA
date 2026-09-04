import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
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
    private readonly configService: ConfigService,
  ) {}

  getLiveness(): HealthResponse {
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
      environment: this.configService.get<string>("NODE_ENV", "development"),
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
