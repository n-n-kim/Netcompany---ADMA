import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { hashPassword, verifyPassword } from '../src/modules/iam/password';
import { LoginDto } from '../src/modules/iam/dto/auth.dto';
import { assertBrowserMutation, cookieOptions, readCookie } from '../src/modules/iam/auth-cookies';
import { GoogleIdentityService } from '../src/modules/iam/google-identity.service';

test('password hashes are salted and reject wrong / missing / malformed credentials', async () => {
  const password = 'ADMA test passphrase 2026!';
  const hash = await hashPassword(password);
  assert.notEqual(hash, await hashPassword(password));
  assert.equal(hash.includes(password), false);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
  assert.equal(await verifyPassword(password, null), false);
  assert.equal(await verifyPassword(password, 'scrypt$invalid$hash'), false);
});

test('login normalizes email without changing passwords and bounds inputs', () => {
  assert.deepEqual(LoginDto.schema.parse({ email: ' User@Gmail.com ', password: ' password ' }), { email: 'user@gmail.com', password: ' password ' });
  assert.equal(LoginDto.schema.safeParse({ email: 'invalid', password: 'x' }).success, false);
  assert.equal(LoginDto.schema.safeParse({ email: 'u@example.com', password: '' }).success, false);
  assert.equal(LoginDto.schema.safeParse({ email: 'u@example.com', password: 'x'.repeat(129) }).success, false);
});

test('cookie mutations require both a trusted origin and a custom CSRF header', () => {
  const request = { method: 'POST', headers: { origin: 'http://localhost:8443', 'x-adma-csrf': '1' } } as unknown as Request;
  assert.doesNotThrow(() => assertBrowserMutation(request, 'http://localhost:8443'));
  assert.throws(() => assertBrowserMutation({ ...request, headers: { origin: 'http://localhost:8443' } } as Request, 'http://localhost:8443'));
  assert.throws(() => assertBrowserMutation({ ...request, headers: { ...request.headers, origin: 'https://evil.example' } } as Request, 'http://localhost:8443'));
  assert.throws(() => assertBrowserMutation({ ...request, headers: { 'x-adma-csrf': '1' } } as unknown as Request, 'http://localhost:8443'));
  assert.deepEqual(cookieOptions(true), { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/auth' });
  assert.equal(readCookie({ headers: { cookie: 'other=x; adma_access=%broken' } } as Request, 'adma_access'), undefined);
});

test('Google verification checks audience, nonce, verified email and stable identity', async () => {
  const service = new GoogleIdentityService(new ConfigService({ auth: { googleClientId: 'test-client.apps.googleusercontent.com' } }) as never);
  let payload: Record<string, unknown> = { sub: 'google-sub', email: 'User@gmail.com', email_verified: true, nonce: 'expected-nonce' };
  const client = (service as unknown as { client: { verifyIdToken: (input: unknown) => Promise<unknown> } }).client;
  client.verifyIdToken = async input => {
    assert.deepEqual(input, { idToken: 'signed-google-token', audience: 'test-client.apps.googleusercontent.com' });
    return { getPayload: () => payload };
  };
  assert.deepEqual(await service.verify('signed-google-token', 'expected-nonce'), { subject: 'google-sub', email: 'user@gmail.com', authoritative: true });
  await assert.rejects(service.verify('signed-google-token', 'wrong-nonce'), UnauthorizedException);
  await assert.rejects(service.verify('signed-google-token', undefined), UnauthorizedException);
  payload = { ...payload, email_verified: false };
  await assert.rejects(service.verify('signed-google-token', 'expected-nonce'), UnauthorizedException);
  payload = { ...payload, email_verified: true, email: 'someone@third-party.example' };
  assert.equal((await service.verify('signed-google-token', 'expected-nonce')).authoritative, false);
  client.verifyIdToken = async () => { throw new Error('invalid signature / audience / issuer / expiry'); };
  await assert.rejects(service.verify('signed-google-token', 'expected-nonce'), UnauthorizedException);
});
