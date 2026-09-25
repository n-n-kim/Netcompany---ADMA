import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import type { EnvConfig } from 'src/config/env.config';
import { UserRepository } from '../user/repositories/user.repository';
import { UserItemResponseDto } from '../user/dtos/responses/user-item-response.dto';
import { User } from '../user/entities/user.entity';
import { LoginDto } from './dtos/requests/login.dto';

export interface JwtPayload {
  sub: string;    // user id
  email: string;
  role: string;
  roleName: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<EnvConfig, true>,
  ) {}

  // ─── Private helpers ────────────────────────────────────────────────────────

  private mapToProfile(user: User): UserItemResponseDto {
    const dto = new UserItemResponseDto();
    dto.id = user.id;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    dto.name = user.name;
    dto.email = user.email;
    dto.role = user.role;
    dto.roleName = user.roleName;
    dto.clubId = user.clubId;
    return dto;
  }

  // ─── login ──────────────────────────────────────────────────────────────────

  async login(dto: LoginDto): Promise<{ accessToken: string; user: UserItemResponseDto }> {
    const user = await this.userRepository.findOne({ where: { email: dto.email } as any });

    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const isPasswordValid = await compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      roleName: user.roleName,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: this.mapToProfile(user),
    };
  }

  // ─── getProfile ─────────────────────────────────────────────────────────────

  async getProfile(userId: string): Promise<UserItemResponseDto> {
    const user = await this.userRepository.findOne({ where: { id: userId } as any });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.mapToProfile(user);
  }
}
