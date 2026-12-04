import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { ValidateApiKeyUseCase } from '../../../api-keys/application/use-cases/validate-api-key.use-case.js';
import { VALIDATE_API_KEY_USE_CASE } from '../../../api-keys/application/use-cases/tokens.js';

@Injectable()
export class McpApiKeyGuard implements CanActivate {
  constructor(
    @Inject(VALIDATE_API_KEY_USE_CASE)
    private readonly validateApiKey: ValidateApiKeyUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    // 1) Try Bearer token first
    const authHeader = request.header('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token.length > 0) {
        const result = await this.validateApiKey.execute(token);
        if (!result) {
          throw new UnauthorizedException('Chave de API inválida ou ausente.');
        }
        // Optionally attach user info to request
        (request as Request & { mcpUserId?: string }).mcpUserId = result.userId;
        return true;
      }
      throw new UnauthorizedException('Chave de API inválida ou ausente.');
    }

    // 2) Fallback to x-api-key env
    const configuredKey = process.env.MCP_SERVER_API_KEY;
    if (!configuredKey || configuredKey.trim().length === 0) {
      throw new UnauthorizedException(
        'Servidor MCP não configurado (MCP_SERVER_API_KEY ausente).',
      );
    }
    const providedKey = request.header('x-api-key');
    if (!providedKey || providedKey !== configuredKey) {
      throw new UnauthorizedException('Chave de API inválida ou ausente.');
    }
    return true;
  }
}
