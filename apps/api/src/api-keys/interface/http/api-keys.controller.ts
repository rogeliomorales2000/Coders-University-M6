import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { CreateApiKeyUseCase } from '../../application/use-cases/create-api-key.use-case.js';
import { ListApiKeysUseCase } from '../../application/use-cases/list-api-keys.use-case.js';
import { RevokeApiKeyUseCase } from '../../application/use-cases/revoke-api-key.use-case.js';
import {
  CREATE_API_KEY_USE_CASE,
  LIST_API_KEYS_USE_CASE,
  REVOKE_API_KEY_USE_CASE,
} from '../../application/use-cases/tokens.js';
import {
  apiKeyIdParamSchema,
  createApiKeySchema,
  type CreateApiKeyBody,
} from './schemas/api-key.schema.js';

type AuthRequest = Request & { user?: { sub: string } };

@Controller('api-keys')
export class ApiKeysController {
  constructor(
    @Inject(CREATE_API_KEY_USE_CASE)
    private readonly createApiKey: CreateApiKeyUseCase,
    @Inject(LIST_API_KEYS_USE_CASE)
    private readonly listApiKeys: ListApiKeysUseCase,
    @Inject(REVOKE_API_KEY_USE_CASE)
    private readonly revokeApiKey: RevokeApiKeyUseCase,
  ) {}

  @Get()
  async list(@Req() req: AuthRequest) {
    const userId = req.user?.sub;
    if (!userId) {
      return { data: [] };
    }
    const keys = await this.listApiKeys.execute(userId);
    return {
      data: keys.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.keyPrefix,
        createdAt: k.createdAt,
        expiresAt: k.expiresAt,
        revokedAt: k.revokedAt,
        lastUsedAt: k.lastUsedAt,
        status: k.revokedAt
          ? 'revoked'
          : k.expiresAt.getTime() <= Date.now()
            ? 'expired'
            : 'active',
      })),
    };
  }

  @Post()
  async create(@Req() req: AuthRequest, @Body() body: CreateApiKeyBody) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new Error('Unauthorized');
    }
    const parsed = createApiKeySchema.safeParse(body);
    const name = parsed.success ? (parsed.data.name ?? null) : null;
    const result = await this.createApiKey.execute({ userId, name });
    return {
      id: result.id,
      name: result.name,
      keyPrefix: result.keyPrefix,
      createdAt: result.createdAt,
      expiresAt: result.expiresAt,
      secret: result.secret,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@Req() req: AuthRequest, @Param('id') id: string) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new Error('Unauthorized');
    }
    const parsedId = apiKeyIdParamSchema.safeParse({ id });
    if (!parsedId.success) {
      throw new Error('Invalid id');
    }
    await this.revokeApiKey.execute(userId, parsedId.data.id);
  }
}
