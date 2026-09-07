import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { EnvConfig } from '../../config/env.config';

@Injectable()
export class GoogleIdentityService {
  private readonly client = new OAuth2Client();
  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  async verify(credential: string, nonce: string | undefined) {
    const clientId = this.config.get('auth.googleClientId', { infer: true });
    if (!clientId) throw new ServiceUnavailableException('Google sign-in is not configured');
    if (!nonce) throw new UnauthorizedException('Google sign-in expired. Please try again.');
    try {
      const ticket = await this.client.verifyIdToken({ idToken: credential, audience: clientId });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email || !payload.email_verified || (payload as unknown as { nonce?: string }).nonce !== nonce) {
        throw new Error('Invalid identity');
      }
      return { subject: payload.sub, email: payload.email.toLowerCase(), authoritative: payload.email.toLowerCase().endsWith('@gmail.com') || Boolean(payload.hd) };
    } catch {
      throw new UnauthorizedException('Unable to verify your Google account. Please try again.');
    }
  }
}
