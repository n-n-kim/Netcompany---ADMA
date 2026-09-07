import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { AuthSession } from './entities/auth-session.entity';
import { verifyPassword } from './password';
import { GoogleIdentityService } from './google-identity.service';
import { SESSION_SECONDS } from './auth-cookies';

export interface AccessClaims { sub: string; sid: string; kind: 'access'; }
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const sessionId = (token?: string) => token && /^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.[a-f0-9]{64}$/.test(token) ? token.slice(0, 36) : undefined;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
    private readonly google: GoogleIdentityService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.users.createQueryBuilder('user').addSelect('user.passwordHash').where('user.email = :email', { email }).getOne();
    const matches = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user?.isActive || !matches) throw new UnauthorizedException('Email or password is incorrect');
    return this.createSession(user);
  }

  async loginGoogle(credential: string, nonce?: string) {
    const identity = await this.google.verify(credential, nonce);
    let user = await this.users.findOne({ where: { googleSubject: identity.subject } });
    if (!user && identity.authoritative) {
      const candidate = await this.users.findOne({ where: { email: identity.email, googleSubject: IsNull(), isActive: true } });
      if (candidate) {
        await this.users.update({ id: candidate.id, googleSubject: IsNull() }, { googleSubject: identity.subject });
        user = await this.users.findOne({ where: { id: candidate.id, googleSubject: identity.subject } });
      }
    }
    if (!user?.isActive) throw new UnauthorizedException('This Google account has not been enabled for ADMA. Contact your administrator.');
    return this.createSession(user);
  }

  private async createSession(user: User) {
    const session = this.sessions.create({ id: randomUUID(), userId: user.id, refreshHash: '', expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000), revokedAt: null });
    const refreshToken = `${session.id}.${randomBytes(32).toString('hex')}`;
    session.refreshHash = digest(refreshToken);
    await this.sessions.save(session);
    return this.issue(session, refreshToken);
  }

  private async issue(session: AuthSession, refreshToken: string) {
    const accessToken = await this.jwt.signAsync({ sub: session.userId, sid: session.id, kind: 'access' } satisfies AccessClaims);
    return { accessToken, refreshToken, expiresAt: session.expiresAt, user: await this.profile(session.userId) };
  }

  async refresh(token?: string) {
    const id = sessionId(token);
    if (!id || !token) throw new UnauthorizedException('Session expired. Please sign in again.');
    const result = await this.dataSource.transaction(async manager => {
      const repository = manager.getRepository(AuthSession);
      const session = await repository.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now() || session.refreshHash !== digest(token)) {
        throw new UnauthorizedException('Session expired. Please sign in again.');
      }
      const user = await manager.getRepository(User).findOne({ where: { id: session.userId, isActive: true } });
      if (!user) throw new UnauthorizedException('Session expired. Please sign in again.');
      const refreshToken = `${id}.${randomBytes(32).toString('hex')}`;
      session.refreshHash = digest(refreshToken);
      await repository.save(session);
      return { session, refreshToken };
    });
    return this.issue(result.session, result.refreshToken);
  }

  async authenticate(token: string): Promise<User> {
    let claims: AccessClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessClaims>(token);
      if (claims.kind !== 'access' || !claims.sub || !claims.sid) throw new Error();
    } catch { throw new UnauthorizedException('Invalid or expired access token'); }
    const session = await this.sessions.findOne({ where: { id: claims.sid, userId: claims.sub, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) } });
    if (!session) throw new UnauthorizedException('Session expired. Please sign in again.');
    const user = await this.users.findOne({ where: { id: claims.sub, isActive: true }, relations: { club: true } });
    if (!user) throw new UnauthorizedException('Session expired. Please sign in again.');
    return user;
  }

  async logout(refreshToken?: string, accessToken?: string): Promise<void> {
    const ids = new Set<string>();
    const id = sessionId(refreshToken);
    if (id && refreshToken) {
      const session = await this.sessions.findOne({ where: { id, refreshHash: digest(refreshToken) } });
      if (session) ids.add(session.id);
    }
    if (accessToken) {
      try {
        const claims = await this.jwt.verifyAsync<AccessClaims>(accessToken, { ignoreExpiration: true });
        if (claims.kind === 'access' && claims.sid) ids.add(claims.sid);
      } catch { /* Logout is idempotent, including missing credentials. */ }
    }
    for (const value of ids) await this.sessions.update({ id: value, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async profile(id: string) {
    const user = await this.users.findOne({ where: { id, isActive: true }, relations: { club: true } });
    if (!user) throw new UnauthorizedException('Account is unavailable');
    return this.serializeUser(user);
  }

  serializeUser(user: User) {
    return { id: user.id, email: user.email, name: user.name, role: user.role, clubId: user.clubId, club: user.club?.name ?? null };
  }
}
