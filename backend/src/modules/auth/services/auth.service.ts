import { Injectable, UnauthorizedException, ServiceUnavailableException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { randomBytes, createHash } from 'node:crypto';
import { Repository, IsNull, MoreThan } from 'typeorm';
import { UserPayload } from 'src/common/types/user-payload';
import type { EnvConfig } from 'src/config/env.config';
import { UserItemResponseDto } from '../../user/dto/responses/user-item-response.dto';
import { User } from '../../user/entities/user.entity';
import { UserRepository } from '../../user/repositories/user.repository';
import { GoogleLoginDto, ResetPasswordDto, ChangePasswordDto } from '../dto/requests/auth-account.dto';
import { LoginDto } from '../dto/requests/login.dto';
import { AuthSession } from '../entities/auth-session.entity';

export type Tokens = { accessToken: string; refreshToken: string; user: UserItemResponseDto };

@Injectable()
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<EnvConfig, true>,
  ) {}

  private mapToProfile(user: User): UserItemResponseDto {
    const dto = new UserItemResponseDto();
    dto.id = user.id;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    dto.name = user.name;
    dto.email = user.email;
    dto.roleName = user.roleName;
    dto.clubId = user.clubId;
    dto.clubName = user.club?.name ?? null;
    dto.isActive = user.isActive;
    dto.googleLinked = Boolean(user.googleSubject);
    return dto;
  }

  async login(dto: LoginDto): Promise<Tokens> {
    const user = await this.userRepository.findOne({ where: { email: dto.email.toLowerCase().trim() } as any, relations: { club: true } });
    if (!user || !user.isActive || !(await compare(dto.password, user.password))) {
      throw new UnauthorizedException('Email or password is not correct');
    }
    return this.issueSession(user);
  }

  async googleLogin(dto: GoogleLoginDto): Promise<Tokens> {
    const clientId = this.configService.get('google.clientId', { infer: true });
    if (!clientId) throw new ServiceUnavailableException('Google Sign-in is not configured');
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.credential)}`);
    if (!response.ok) throw new UnauthorizedException('Google credential is invalid or expired');
    const profile = await response.json() as { sub?: string; aud?: string; email?: string; email_verified?: string | boolean };
    const emailVerified = profile.email_verified === true || profile.email_verified === 'true';
    if (profile.aud !== clientId || !profile.sub || !profile.email || !emailVerified) {
      throw new UnauthorizedException('Google account could not be verified');
    }
    const user = await this.userRepository.findOne({ where: { email: profile.email.toLowerCase() } as any, relations: { club: true } });
    if (!user || !user.isActive) throw new UnauthorizedException('This Google account is not provisioned for ADMA');
    if (user.googleSubject && user.googleSubject !== profile.sub) throw new UnauthorizedException('Google account does not match the linked account');
    if (!user.googleSubject) {
      user.googleSubject = profile.sub;
      await this.userRepository.save(user);
    }
    return this.issueSession(user);
  }

  async refresh(refreshToken: string | undefined): Promise<Tokens> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token not found');
    let payload: UserPayload & { type?: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken);
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }
    if (payload.type !== 'refresh' || !payload.sessionId) throw new UnauthorizedException('Refresh token is invalid');
    const session = await this.sessions.findOne({
      where: { id: payload.sessionId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { user: { club: true } },
    });
    if (!session || sha256(refreshToken) !== session.refreshHash || !session.user.isActive) {
      throw new UnauthorizedException('Session is no longer active');
    }
    const tokens = await this.tokensFor(session.user, session.id);
    session.refreshHash = sha256(tokens.refreshToken);
    await this.sessions.save(session);
    return { ...tokens, user: this.mapToProfile(session.user) };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    try {
      const payload = await this.jwtService.verifyAsync<UserPayload>(refreshToken);
      if (payload.sessionId) await this.sessions.update({ id: payload.sessionId }, { revokedAt: new Date() });
    } catch {
      // Cookies are still cleared when an expired or malformed token is presented.
    }
  }

  async forgotPassword(email: string): Promise<{ resetToken?: string }> {
    const user = await this.userRepository.findOne({ where: { email: email.toLowerCase().trim(), isActive: true } as any });
    if (!user) return {};
    const token = randomBytes(32).toString('hex');
    user.passwordResetHash = sha256(token);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60_000);
    await this.userRepository.save(user);
    return this.configService.get('env', { infer: true }) === 'production' ? {} : { resetToken: token };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { passwordResetHash: sha256(dto.token), passwordResetExpiresAt: MoreThan(new Date()), isActive: true } as any,
    });
    if (!user) throw new BadRequestException('Reset link is invalid or expired');
    user.password = await hash(dto.password, 10);
    user.passwordResetHash = null;
    user.passwordResetExpiresAt = null;
    await this.userRepository.save(user);
    await this.sessions.update({ userId: user.id, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.userRepository.findOne({ where: { id: userId, isActive: true } as any });
    if (!user || !(await compare(dto.currentPassword, user.password))) throw new BadRequestException('Current password is not correct');
    user.password = await hash(dto.newPassword, 10);
    await this.userRepository.save(user);
    await this.sessions.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async getProfile(userId: string): Promise<UserItemResponseDto> {
    const user = await this.userRepository.findOne({ where: { id: userId, isActive: true } as any, relations: { club: true } });
    if (!user) throw new UnauthorizedException('User not found or inactive');
    return this.mapToProfile(user);
  }

  private async issueSession(user: User): Promise<Tokens> {
    const expiresAt = new Date(Date.now() + durationMs(this.configService.get('jwt.refreshExpiresIn', { infer: true })));
    let session = this.sessions.create({ userId: user.id, refreshHash: 'pending', expiresAt, revokedAt: null });
    session = await this.sessions.save(session);
    const tokens = await this.tokensFor(user, session.id);
    session.refreshHash = sha256(tokens.refreshToken);
    await this.sessions.save(session);
    return { ...tokens, user: this.mapToProfile(user) };
  }

  private async tokensFor(user: User, sessionId: string) {
    const payload: UserPayload = { userId: user.id, email: user.email, roleName: user.roleName, clubId: user.clubId, sessionId };
    const accessToken = await this.jwtService.signAsync({ ...payload, type: 'access' });
    const refreshToken = await this.jwtService.signAsync(
      { ...payload, type: 'refresh' },
      { expiresIn: this.configService.get('jwt.refreshExpiresIn', { infer: true }) as any },
    );
    return { accessToken, refreshToken };
  }
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function durationMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) return 30 * 24 * 60 * 60_000;
  const amount = Number(match[1]);
  const unit = match[2] as 's' | 'm' | 'h' | 'd';
  return amount * ({ s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit] ?? 86_400_000);
}
