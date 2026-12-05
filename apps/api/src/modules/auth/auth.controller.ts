import { Body, Controller, Get, HttpCode, Inject, Post, Query, Req, Res } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import type { AuthTokens, SelfUser } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { CurrentUser, Public, RequestUser } from '../../common/decorators';
import { RateLimit } from '../../common/rate-limit';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService, SessionResult } from './auth.service';
import { GoogleService, OAuthTransaction } from './google.service';

const REFRESH_COOKIE = 'rvc_refresh';
const OAUTH_COOKIE = 'rvc_oauth';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly auth: AuthService,
    private readonly google: GoogleService,
    private readonly users: UsersService,
  ) {}

  private refreshCookieOptions(expires: Date): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.nodeEnv === 'production' || this.config.cookieSameSite === 'none',
      sameSite: this.config.cookieSameSite,
      path: '/api/v1/auth',
      expires,
      ...(this.config.cookieDomain ? { domain: this.config.cookieDomain } : {}),
    };
  }

  private setSession(res: Response, session: SessionResult): AuthTokens {
    res.cookie(REFRESH_COOKIE, session.refreshToken, this.refreshCookieOptions(session.refreshExpiresAt));
    return session.tokens;
  }

  @Public()
  @RateLimit(10, 60)
  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response): Promise<AuthTokens> {
    return this.setSession(res, await this.auth.register(dto.username, dto.password));
  }

  @Public()
  @RateLimit(10, 60)
  @HttpCode(200)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<AuthTokens> {
    return this.setSession(res, await this.auth.login(dto.username, dto.password));
  }

  @Public()
  @RateLimit(60, 60)
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthTokens> {
    return this.setSession(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE]));
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth', ...(this.config.cookieDomain ? { domain: this.config.cookieDomain } : {}) });
  }

  @Get('me')
  async me(@CurrentUser() user: RequestUser): Promise<SelfUser> {
    const row = await this.users.findById(user.id);
    return this.users.toSelf(row!);
  }

  @Public()
  @RateLimit(20, 60)
  @Get('google')
  googleStart(@Res() res: Response): void {
    const { url, tx } = this.google.begin();
    res.cookie(OAUTH_COOKIE, JSON.stringify(tx), {
      httpOnly: true,
      secure: this.config.nodeEnv === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth/google',
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(url);
  }

  @Public()
  @RateLimit(20, 60)
  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    let tx: OAuthTransaction | null = null;
    try {
      tx = JSON.parse(req.cookies?.[OAUTH_COOKIE] ?? 'null');
    } catch {
      tx = null;
    }
    res.clearCookie(OAUTH_COOKIE, { path: '/api/v1/auth/google' });
    const subject = await this.google.complete(code, state, tx);
    const user = await this.users.findOrCreateGoogle(subject);
    await this.users.liftExpiredSuspension(user.id);
    const fresh = (await this.users.findById(user.id))!;
    this.users.assertCanSignIn(fresh);
    const session = await this.auth.issueSession(fresh);
    res.cookie(REFRESH_COOKIE, session.refreshToken, this.refreshCookieOptions(session.refreshExpiresAt));
    // The web app exchanges the refresh cookie for an in-memory access token.
    res.redirect(`${this.config.appPublicUrl}/auth/callback`);
  }
}
