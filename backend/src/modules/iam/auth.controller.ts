import { Body, Controller, Get, Header, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import type { EnvConfig } from '../../config/env.config';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { ACCESS_COOKIE, ACCESS_SECONDS, REFRESH_COOKIE, GOOGLE_NONCE_COOKIE, assertBrowserMutation, clearAuthCookies, cookieOptions, readCookie } from './auth-cookies';
import { GoogleLoginDto, LoginDto } from './dto/auth.dto';
import { User } from './entities/user.entity';

@ApiTags('auth')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService<EnvConfig, true>) {}
  private get secure() { return this.config.get('env', { infer: true }) === 'production'; }
  private checkOrigin(request: Request) { assertBrowserMutation(request, this.config.get('cors.origins', { infer: true })); }

  private respond(response: Response, result: Awaited<ReturnType<AuthService['login']>>) {
    response.setHeader('Cache-Control', 'no-store');
    response.cookie(ACCESS_COOKIE, result.accessToken, { ...cookieOptions(this.secure, '/api'), maxAge: ACCESS_SECONDS * 1000 });
    response.cookie(REFRESH_COOKIE, result.refreshToken, { ...cookieOptions(this.secure), maxAge: Math.max(0, result.expiresAt.getTime() - Date.now()) });
    return { user: result.user };
  }

  @Public() @Post('login') @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(@Body() dto: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.checkOrigin(request);
    const result = await this.auth.login(dto.email, dto.password);
    await this.auth.logout(readCookie(request, REFRESH_COOKIE), readCookie(request, ACCESS_COOKIE));
    return this.respond(response, result);
  }

  @Public() @Get('google/config') @Header('Cache-Control', 'no-store')
  googleConfig(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const clientId = this.config.get('auth.googleClientId', { infer: true });
    if (!clientId) return { clientId: null, nonce: null };
    const previous = readCookie(request, GOOGLE_NONCE_COOKIE);
    const nonce = previous && /^[a-f0-9]{64}$/.test(previous) ? previous : randomBytes(32).toString('hex');
    response.cookie(GOOGLE_NONCE_COOKIE, nonce, { ...cookieOptions(this.secure), maxAge: 10 * 60 * 1000 });
    return { clientId, nonce };
  }

  @Public() @Post('google') @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async googleLogin(@Body() dto: GoogleLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.checkOrigin(request);
    const result = await this.auth.loginGoogle(dto.credential, readCookie(request, GOOGLE_NONCE_COOKIE));
    await this.auth.logout(readCookie(request, REFRESH_COOKIE), readCookie(request, ACCESS_COOKIE));
    response.clearCookie(GOOGLE_NONCE_COOKIE, cookieOptions(this.secure));
    return this.respond(response, result);
  }

  @Public() @Post('refresh') @HttpCode(200)
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.checkOrigin(request);
    return this.respond(response, await this.auth.refresh(readCookie(request, REFRESH_COOKIE)));
  }

  @Get('me') @Header('Cache-Control', 'no-store')
  me(@Req() request: Request & { user: User }) { return { user: this.auth.serializeUser(request.user) }; }

  @Public() @Post('logout') @HttpCode(204) @Header('Cache-Control', 'no-store')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.checkOrigin(request);
    await this.auth.logout(readCookie(request, REFRESH_COOKIE), readCookie(request, ACCESS_COOKIE));
    clearAuthCookies(response, this.secure);
  }
}
