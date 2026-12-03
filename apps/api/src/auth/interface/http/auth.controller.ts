import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtService } from '@nestjs/jwt';
import { Public } from './public.decorator.js';
import { SimpleRateLimitGuard } from '../../../common/simple-rate-limit.guard.js';
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from './schemas/auth.schema.js';
import { LOGIN_USE_CASE, REGISTER_USE_CASE } from '../../application/tokens.js';
import type {
  LoginUseCase,
  RegisterUseCase,
} from '../../application/use-cases/auth.use-cases.js';

function getCookieOptions() {
  const maxAgeMs = Number(process.env.AUTH_COOKIE_MAX_AGE_MS || 15 * 60 * 1000);
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProd,
    maxAge: maxAgeMs,
    path: '/',
  };
}

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(REGISTER_USE_CASE)
    private readonly registerUseCase: RegisterUseCase,
    @Inject(LOGIN_USE_CASE)
    private readonly loginUseCase: LoginUseCase,
    private readonly jwtService: JwtService,
  ) {}

  @Public()
  @Post('register')
  async register(
    @Body({ schema: registerSchema }) body: RegisterInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.registerUseCase.execute({
      email: body.email,
      password: body.password,
    });
    const cookieName = process.env.AUTH_COOKIE_NAME || 'auth_token';
    const token = this.jwtService.sign(
      { sub: user.id, email: user.email },
      {
        secret: process.env.JWT_SECRET || 'dev-secret-change-me',
        expiresIn: '15m',
      },
    );
    res.cookie(cookieName, token, getCookieOptions());
    return { id: user.id, email: user.email, createdAt: user.createdAt };
  }

  @Public()
  @Post('login')
  @UseGuards(new SimpleRateLimitGuard(10, 60_000))
  @HttpCode(HttpStatus.OK)
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.loginUseCase.execute({
      email: body.email,
      password: body.password,
    });
    const cookieName = process.env.AUTH_COOKIE_NAME || 'auth_token';
    const token = this.jwtService.sign(
      { sub: user.id, email: user.email },
      {
        secret: process.env.JWT_SECRET || 'dev-secret-change-me',
        expiresIn: '15m',
      },
    );
    res.cookie(cookieName, token, getCookieOptions());
    return { id: user.id, email: user.email };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Res({ passthrough: true }) res: Response) {
    const cookieName = process.env.AUTH_COOKIE_NAME || 'auth_token';
    res.clearCookie(cookieName, { path: '/' });
  }
}
