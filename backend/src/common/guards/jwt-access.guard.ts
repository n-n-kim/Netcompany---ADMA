import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { PUBLIC } from '../decorators/public.decorator';
import { AuthService } from '../../modules/iam/auth.service';
import { ACCESS_COOKIE, assertBrowserMutation, readCookie } from '../../modules/iam/auth-cookies';
import type { EnvConfig } from '../../config/env.config';
import type { User } from '../../modules/iam/entities/user.entity';

@Injectable()
export class JwtAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService, private readonly config: ConfigService<EnvConfig, true>) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const request = context.switchToHttp().getRequest<Request & { user: User }>();
    const [type, bearer] = request.headers.authorization?.split(' ') ?? [];
    const token = type === 'Bearer' ? bearer : readCookie(request, ACCESS_COOKIE);
    if (!token) throw new UnauthorizedException('Please sign in to continue');
    if (type !== 'Bearer') assertBrowserMutation(request, this.config.get('cors.origins', { infer: true }));
    request.user = await this.auth.authenticate(token);
    return true;
  }
}
