import { Inject, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { randomBytes } from 'node:crypto';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export interface OAuthTransaction { state: string; nonce: string }

/** Google OpenID Connect authorisation-code flow with state and nonce checks. */
@Injectable()
export class GoogleService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  get enabled(): boolean {
    return this.config.google !== null;
  }

  begin(): { url: string; tx: OAuthTransaction } {
    const google = this.require();
    const tx = { state: randomBytes(16).toString('base64url'), nonce: randomBytes(16).toString('base64url') };
    const params = new URLSearchParams({
      client_id: google.clientId,
      redirect_uri: google.redirectUri,
      response_type: 'code',
      scope: 'openid',
      state: tx.state,
      nonce: tx.nonce,
      prompt: 'select_account',
    });
    return { url: `${AUTH_URL}?${params.toString()}`, tx };
  }

  async complete(code: string, returnedState: string, tx: OAuthTransaction | null): Promise<string> {
    const google = this.require();
    if (!tx || !returnedState || returnedState !== tx.state) throw new UnauthorizedException('Invalid OAuth state');
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: google.redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!res.ok) throw new UnauthorizedException('OAuth code exchange failed');
    const body = (await res.json()) as { id_token?: string };
    if (!body.id_token) throw new UnauthorizedException('Missing id_token');
    const { payload } = await jwtVerify(body.id_token, JWKS, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: google.clientId,
    }).catch(() => {
      throw new UnauthorizedException('Invalid id_token');
    });
    if (payload.nonce !== tx.nonce) throw new UnauthorizedException('Invalid nonce');
    if (typeof payload.sub !== 'string' || payload.sub === '') throw new UnauthorizedException('Missing subject');
    return payload.sub;
  }

  private require(): NonNullable<AppConfig['google']> {
    if (!this.config.google) throw new ServiceUnavailableException('Google sign-in is not configured');
    return this.config.google;
  }
}
