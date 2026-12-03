import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class McpApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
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
