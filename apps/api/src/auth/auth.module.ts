import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service.js';
import { USER_REPOSITORY } from './domain/user.repository.js';
import { PrismaUserRepository } from './infrastructure/prisma-user.repository.js';
import {
  RegisterUseCase,
  LoginUseCase,
} from './application/use-cases/auth.use-cases.js';
import { LOGIN_USE_CASE, REGISTER_USE_CASE } from './application/tokens.js';
import { AuthController } from './interface/http/auth.controller.js';
import { AuthGuard } from './interface/http/auth.guard.js';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dev-secret-change-me',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [AuthController],
  providers: [
    PrismaService,
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: REGISTER_USE_CASE,
      useFactory: (repo: PrismaUserRepository) => new RegisterUseCase(repo),
      inject: [USER_REPOSITORY],
    },
    {
      provide: LOGIN_USE_CASE,
      useFactory: (repo: PrismaUserRepository) => new LoginUseCase(repo),
      inject: [USER_REPOSITORY],
    },
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
  exports: [JwtModule],
})
export class AuthModule {}
