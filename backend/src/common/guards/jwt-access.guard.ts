import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { PUBLIC } from '../decorators/public.decorator';
import type { UserPayload } from '../types/user-payload';

@Injectable()
export class JwtAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Access token not found');
    }

    try {
      const payload = await this.jwtService.verifyAsync<UserPayload>(token);
      if (payload.type === 'refresh') throw new UnauthorizedException('Refresh tokens cannot access the API');

      const rows = await this.dataSource.query(
        `SELECT id, role_name, club_id, is_active FROM "user" WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [payload.userId],
      ) as Array<{ id: string; role_name: UserPayload['roleName']; club_id: string | null; is_active: boolean }>;
      const account = rows[0];
      if (!account?.is_active) throw new UnauthorizedException('Account is inactive');

      if (payload.sessionId) {
        const sessions = await this.dataSource.query(
          `SELECT id FROM auth_session WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL AND expires_at > now() LIMIT 1`,
          [payload.sessionId, payload.userId],
        ) as Array<{ id: string }>;
        if (!sessions.length) throw new UnauthorizedException('Session is no longer active');
      }

      (request as any).user = {
        ...payload,
        roleName: account.role_name,
        clubId: account.club_id,
      } satisfies UserPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    return true;
  }

  private extractToken(request: Request): string | undefined {
    // 1. Cookie (ưu tiên)
    const cookieToken = request.cookies?.accessToken;
    if (cookieToken) return cookieToken;

    // 2. Authorization header fallback
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}

