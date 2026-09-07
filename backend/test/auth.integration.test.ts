import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { DataSource } from 'typeorm';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { AuthService } from '../src/modules/iam/auth.service';
import { GoogleIdentityService } from '../src/modules/iam/google-identity.service';
import { hashPassword } from '../src/modules/iam/password';
import { CreateClubs1725360000000 } from '../../database/migrations/1725360000000-CreateClubs';
import { CreateAuthentication1788768000000 } from '../../database/migrations/1788768000000-CreateAuthentication';

const testUrl = process.env.AUTH_TEST_DATABASE_URL;

test('authentication HTTP and PostgreSQL lifecycle', { skip: !testUrl, timeout: 120000 }, async t => {
  // Create and remove ONLY this uniquely named database, never the supplied database.
  const databaseName = `adma_auth_${randomBytes(8).toString('hex')}_test`;
  const admin = new DataSource({ type: 'postgres', url: testUrl });
  await admin.initialize();
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  const url = new URL(testUrl!);
  url.pathname = `/${databaseName}`;
  let database: DataSource | undefined;
  let app: INestApplication | undefined;
  try {
    database = new DataSource({ type: 'postgres', url: url.toString(), migrations: [CreateClubs1725360000000, CreateAuthentication1788768000000] });
    await database.initialize();
    await database.runMigrations();
    await t.test('authentication migration rolls back and reapplies', async () => {
      await database!.undoLastMigration();
      assert.equal((await database!.query("SELECT to_regclass('users') AS name"))[0].name, null);
      await database!.runMigrations();
    });
    const password = 'ADMA integration password 2026!';
    const [{ id: userId }] = await database.query('INSERT INTO users (email,name,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id', ['test@gmail.com', 'Integration User', await hashPassword(password), 'system_admin']);
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = url.toString();
    process.env.DATABASE_SSL = 'false';
    process.env.DATABASE_LOGGING = 'false';
    process.env.CORS_ORIGINS = 'http://localhost:8443';
    process.env.JWT_SECRET = randomBytes(48).toString('hex');
    process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
    const { AppModule } = await import('../src/modules/app/app.module');
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.listen(0, '127.0.0.1');
    const base = `${await app.getUrl()}/api`;
    const auth = app.get(AuthService);
    const cookies = new Map<string, string>();
    async function request(path: string, method = 'GET', json?: unknown, headers: Record<string, string> = {}, remember = true) {
      const response = await fetch(`${base}${path}`, {
        method, headers: { Origin: 'http://localhost:8443', 'X-ADMA-CSRF': '1', 'Content-Type': 'application/json', Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '), ...headers },
        body: json === undefined ? undefined : JSON.stringify(json),
      });
      if (remember) for (const cookie of response.headers.getSetCookie()) {
        const [name, ...value] = cookie.split(';')[0].split('=');
        if (!value.join('=')) cookies.delete(name); else cookies.set(name, value.join('='));
      }
      return response;
    }

    await t.test('protected APIs reject missing and forged access tokens', async () => {
      assert.equal((await request('/auth/me')).status, 401);
      assert.equal((await request('/clubs', 'GET', undefined, { Authorization: 'Bearer fake' })).status, 401);
    });
    await t.test('input validation and login CSRF protection are active', async () => {
      assert.equal((await request('/auth/login', 'POST', { email: 'invalid', password: '' })).status, 400);
      assert.equal((await request('/auth/login', 'POST', { email: 'test@gmail.com', password }, { Origin: 'https://evil.example' })).status, 403);
    });
    await t.test('unknown accounts and wrong passwords have the same error', async () => {
      const wrong = await request('/auth/login', 'POST', { email: 'test@gmail.com', password: 'wrong' });
      const missing = await request('/auth/login', 'POST', { email: 'nobody@gmail.com', password });
      assert.equal(wrong.status, 401); assert.equal(missing.status, 401);
      assert.equal((await wrong.json()).message, (await missing.json()).message);
    });
    await t.test('password login sets private cookies and only returns the public profile', async () => {
      const result = await request('/auth/login', 'POST', { email: ' TEST@gmail.com ', password });
      assert.equal(result.status, 200);
      assert.equal(result.headers.get('cache-control'), 'no-store');
      assert.equal(result.headers.getSetCookie().every(cookie => cookie.includes('HttpOnly') && cookie.includes('SameSite=Lax')), true);
      const body = await result.json();
      assert.equal(body.user.id, userId);
      assert.equal(body.user.role, 'system_admin');
      assert.equal('passwordHash' in body.user, false);
      assert.equal('accessToken' in body, false);
      assert.equal((await request('/auth/me')).status, 200);
      const row = (await database!.query('SELECT refresh_hash FROM auth_sessions WHERE user_id=$1', [userId]))[0];
      assert.notEqual(row.refresh_hash, cookies.get('adma_refresh'));
    });
    const originalAccess = cookies.get('adma_access')!;
    await t.test('cookie-authenticated mutations reject untrusted origins and missing CSRF headers', async () => {
      assert.equal((await request('/auth/logout', 'POST', undefined, { 'X-ADMA-CSRF': '' })).status, 403);
      assert.equal((await request('/clubs', 'POST', { name: 'X', code: 'X' }, { Origin: 'https://evil.example' })).status, 403);
      assert.equal((await request('/auth/me')).status, 200);
    });
    await t.test('refresh rotates the token and rejects its previous value', async () => {
      const previous = cookies.get('adma_refresh')!;
      assert.equal((await request('/auth/refresh', 'POST')).status, 200);
      assert.notEqual(cookies.get('adma_refresh'), previous);
      assert.equal((await request('/auth/refresh', 'POST', undefined, { Cookie: `adma_refresh=${previous}` }, false)).status, 401);
      assert.equal((await request('/auth/me')).status, 200);
    });
    await t.test('concurrent refresh can consume a token only once', async () => {
      const token = cookies.get('adma_refresh')!;
      const results = await Promise.allSettled([auth.refresh(token), auth.refresh(token)]);
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
      const result = results.find(result => result.status === 'fulfilled') as PromiseFulfilledResult<Awaited<ReturnType<AuthService['refresh']>>>;
      cookies.set('adma_access', result.value.accessToken);
      cookies.set('adma_refresh', result.value.refreshToken);
    });
    await t.test('logout clears cookies and revokes refresh plus previously issued access tokens', async () => {
      const refresh = cookies.get('adma_refresh')!;
      assert.equal((await request('/auth/logout', 'POST')).status, 204);
      assert.equal(cookies.has('adma_access'), false);
      assert.equal(cookies.has('adma_refresh'), false);
      assert.equal((await request('/auth/me', 'GET', undefined, { Authorization: `Bearer ${originalAccess}` })).status, 401);
      assert.equal((await request('/auth/refresh', 'POST', undefined, { Cookie: `adma_refresh=${refresh}` }, false)).status, 401);
      assert.equal((await request('/auth/logout', 'POST')).status, 204);
    });
    await t.test('expired access tokens, absolute session expiry and disabled users are rejected', async () => {
      const login = await auth.login('test@gmail.com', password);
      const jwt = app!.get(JwtService);
      const expired = await jwt.signAsync({ sub: userId, sid: login.refreshToken.slice(0, 36), kind: 'access' }, { expiresIn: -1 });
      assert.equal((await request('/auth/me', 'GET', undefined, { Authorization: `Bearer ${expired}` })).status, 401);
      await database!.query('UPDATE users SET is_active=false WHERE id=$1', [userId]);
      await assert.rejects(auth.authenticate(login.accessToken));
      await assert.rejects(auth.refresh(login.refreshToken));
      await assert.rejects(auth.login('test@gmail.com', password));
      await database!.query('UPDATE users SET is_active=true WHERE id=$1', [userId]);
      await database!.query('UPDATE auth_sessions SET expires_at=now()-interval \'1 second\' WHERE id=$1', [login.refreshToken.slice(0, 36)]);
      await assert.rejects(auth.refresh(login.refreshToken));
      await assert.rejects(auth.authenticate(login.accessToken));
    });
    await t.test('Google login binds pre-provisioned users and refuses unknown accounts', async () => {
      const google = app!.get(GoogleIdentityService);
      let email = 'test@gmail.com';
      let subject = 'google-subject';
      let authoritative = true;
      google.verify = async (_credential, nonce) => {
        assert.ok(nonce);
        return { email, subject, authoritative };
      };
      assert.equal((await request('/auth/google/config')).status, 200);
      assert.equal((await request('/auth/google', 'POST', { credential: 'mocked-google-provider-token' })).status, 200);
      assert.equal((await request('/auth/me')).status, 200);
      assert.equal((await database!.query('SELECT google_subject FROM users WHERE id=$1', [userId]))[0].google_subject, 'google-subject');
      await request('/auth/logout', 'POST');
      await request('/auth/google/config');
      email = 'unknown@gmail.com'; subject = 'unknown-subject';
      assert.equal((await request('/auth/google', 'POST', { credential: 'unknown-google-token' })).status, 401);
      assert.equal((await database!.query('SELECT count(*)::int AS count FROM users'))[0].count, 1);
      email = 'test@gmail.com'; subject = 'different-subject'; authoritative = false;
      assert.equal((await request('/auth/google', 'POST', { credential: 'third-party-token' })).status, 401);
    });
    await t.test('login attempts are rate limited', async () => {
      assert.equal((await request('/auth/login', 'POST', { email: 'test@gmail.com', password })).status, 429);
    });
  } finally {
    await app?.close();
    if (database?.isInitialized) await database.destroy();
    await admin.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
    await admin.destroy();
  }
});
