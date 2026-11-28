import { Body, Controller, Get, Post, Req, Res, UseInterceptors } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import { Cookies } from 'src/common/decorators/cookie-params.decorator';
import { Public } from 'src/common/decorators/public.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { CookiesSetterInterceptor } from 'src/common/interceptors/cookie-setter.interceptor';
import { ChangePasswordDto, ForgotPasswordDto, GoogleLoginDto, ResetPasswordDto } from './dto/requests/auth-account.dto';
import { LoginDto } from './dto/requests/login.dto';
import { AuthService } from './services/auth.service';

const ACCESS = 'accessToken';
const REFRESH = 'refreshToken';
const BASE_COOKIE = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
const ACCESS_COOKIE = { ...BASE_COOKIE, maxAge: 15 * 60_000 };
const REFRESH_COOKIE = { ...BASE_COOKIE, maxAge: 30 * 24 * 60 * 60_000 };

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @Cookies({ name: ACCESS, options: ACCESS_COOKIE }, { name: REFRESH, options: REFRESH_COOKIE })
  @UseInterceptors(new CookiesSetterInterceptor(new Reflector()))
  async login(@Body() dto: LoginDto): Promise<CoreResponse> {
    return this.sessionResponse(await this.authService.login(dto), 'Login successfully');
  }

  @Post('google')
  @Public()
  @Cookies({ name: ACCESS, options: ACCESS_COOKIE }, { name: REFRESH, options: REFRESH_COOKIE })
  @UseInterceptors(new CookiesSetterInterceptor(new Reflector()))
  async google(@Body() dto: GoogleLoginDto): Promise<CoreResponse> {
    return this.sessionResponse(await this.authService.googleLogin(dto), 'Google Sign-in successfully');
  }

  @Post('refresh')
  @Public()
  @Cookies({ name: ACCESS, options: ACCESS_COOKIE }, { name: REFRESH, options: REFRESH_COOKIE })
  @UseInterceptors(new CookiesSetterInterceptor(new Reflector()))
  async refresh(@Req() req: Request): Promise<CoreResponse> {
    return this.sessionResponse(await this.authService.refresh(req.cookies?.[REFRESH]), 'Session refreshed successfully');
  }

  @Post('logout')
  @Public()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<CoreResponse> {
    await this.authService.logout(req.cookies?.[REFRESH]);
    res.clearCookie(ACCESS, { path: '/' });
    res.clearCookie(REFRESH, { path: '/' });
    return { message: 'Logout successfully', data: null };
  }

  @Post('forgot-password')
  @Public()
  async forgot(@Body() dto: ForgotPasswordDto): Promise<CoreResponse> {
    const development = await this.authService.forgotPassword(dto.email);
    return { message: 'If that account exists, password reset instructions have been created', data: development };
  }

  @Post('reset-password')
  @Public()
  async reset(@Body() dto: ResetPasswordDto): Promise<CoreResponse> {
    await this.authService.resetPassword(dto);
    return { message: 'Password reset successfully', data: null };
  }

  @Post('change-password')
  async change(@Req() req: Request, @Body() dto: ChangePasswordDto): Promise<CoreResponse> {
    await this.authService.changePassword((req as any).user.userId, dto);
    return { message: 'Password changed successfully. Please sign in again', data: null };
  }

  @Get('profile')
  async getProfile(@Req() req: Request): Promise<CoreResponse> {
    return { message: 'Get profile successfully', data: { user: await this.authService.getProfile((req as any).user?.userId) } };
  }

  private sessionResponse(result: Awaited<ReturnType<AuthService['login']>>, message: string): CoreResponse {
    return { message, data: { [ACCESS]: result.accessToken, [REFRESH]: result.refreshToken, user: result.user } };
  }
}
