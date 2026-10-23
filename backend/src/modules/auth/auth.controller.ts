import { Body, Controller, Get, Post, Req, Res, UseInterceptors } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dtos/requests/login.dto';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { Public } from 'src/common/decorators/public.decorator';
import { Cookies } from 'src/common/decorators/cookie-params.decorator';
import { CookiesSetterInterceptor } from 'src/common/interceptors/cookie-setter.interceptor';
import { Reflector } from '@nestjs/core';

const ACCESS_TOKEN_COOKIE = 'accessToken';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: '/',
};

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  // ─── POST /auth/login ────────────────────────────────────────────────────────

  @Post('/login')
  @Public()
  @Cookies({ name: ACCESS_TOKEN_COOKIE, options: COOKIE_OPTIONS })
  @UseInterceptors(new CookiesSetterInterceptor(new Reflector()))
  async login(@Body() dto: LoginDto): Promise<CoreResponse> {
    const { accessToken, user } = await this.authService.login(dto);
    return {
      message: 'Login successfully',
      data: {
        [ACCESS_TOKEN_COOKIE]: accessToken,   // interceptor sẽ tự set cookie & xoá field này
        user,
      },
    };
  }

  // ─── POST /auth/logout ───────────────────────────────────────────────────────

  @Post('/logout')
  @Public()
  async logout(@Res({ passthrough: true }) res: Response): Promise<CoreResponse> {
    res.clearCookie(ACCESS_TOKEN_COOKIE, { path: '/' });
    return {
      message: 'Logout successfully',
      data: null,
    };
  }

  // ─── GET /auth/profile ───────────────────────────────────────────────────────

  @Get('/profile')
  async getProfile(@Req() req: Request): Promise<CoreResponse> {
    const userId = (req as any).user?.userId;
    const profile = await this.authService.getProfile(userId);
    return {
      message: 'Get profile successfully',
      data: { user: profile },
    };
  }
}

