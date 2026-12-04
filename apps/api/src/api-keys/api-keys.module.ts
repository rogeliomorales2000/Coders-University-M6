import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { API_KEY_REPOSITORY } from './domain/api-key.repository.js';
import { PrismaApiKeyRepository } from './infrastructure/prisma-api-key.repository.js';
import { CreateApiKeyUseCase } from './application/use-cases/create-api-key.use-case.js';
import { ListApiKeysUseCase } from './application/use-cases/list-api-keys.use-case.js';
import { RevokeApiKeyUseCase } from './application/use-cases/revoke-api-key.use-case.js';
import { ValidateApiKeyUseCase } from './application/use-cases/validate-api-key.use-case.js';
import {
  CREATE_API_KEY_USE_CASE,
  LIST_API_KEYS_USE_CASE,
  REVOKE_API_KEY_USE_CASE,
  VALIDATE_API_KEY_USE_CASE,
} from './application/use-cases/tokens.js';
import { ApiKeysController } from './interface/http/api-keys.controller.js';

@Module({
  controllers: [ApiKeysController],
  providers: [
    PrismaService,
    {
      provide: API_KEY_REPOSITORY,
      useClass: PrismaApiKeyRepository,
    },
    {
      provide: CREATE_API_KEY_USE_CASE,
      useFactory: (repo: PrismaApiKeyRepository) =>
        new CreateApiKeyUseCase(repo),
      inject: [API_KEY_REPOSITORY],
    },
    {
      provide: LIST_API_KEYS_USE_CASE,
      useFactory: (repo: PrismaApiKeyRepository) =>
        new ListApiKeysUseCase(repo),
      inject: [API_KEY_REPOSITORY],
    },
    {
      provide: REVOKE_API_KEY_USE_CASE,
      useFactory: (repo: PrismaApiKeyRepository) =>
        new RevokeApiKeyUseCase(repo),
      inject: [API_KEY_REPOSITORY],
    },
    {
      provide: VALIDATE_API_KEY_USE_CASE,
      useFactory: (repo: PrismaApiKeyRepository) =>
        new ValidateApiKeyUseCase(repo),
      inject: [API_KEY_REPOSITORY],
    },
  ],
  exports: [VALIDATE_API_KEY_USE_CASE],
})
export class ApiKeysModule {}
