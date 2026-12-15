import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { McpApiKeyGuard } from './mcp-api-key.guard.js';
import type { ValidateApiKeyUseCase } from '../../../api-keys/application/use-cases/validate-api-key.use-case.js';

function makeContext(headers: Record<string, string | undefined>) {
  const req: Record<string, unknown> = {
    header: (name: string) =>
      headers[name.toLowerCase()] ?? headers[name] ?? undefined,
  };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext & { __req: typeof req };
}

describe('McpApiKeyGuard', () => {
  const originalEnv = process.env.MCP_SERVER_API_KEY;

  beforeEach(() => {
    process.env.MCP_SERVER_API_KEY = 'env-secret-key';
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.MCP_SERVER_API_KEY;
    } else {
      process.env.MCP_SERVER_API_KEY = originalEnv;
    }
    vi.restoreAllMocks();
  });

  it('permite acesso com Bearer válido (API key do banco)', async () => {
    const execute = vi.fn(async () => ({ userId: 'u1', apiKeyId: 'k1' }));
    const validateApiKey = { execute } as unknown as ValidateApiKeyUseCase;
    const guard = new McpApiKeyGuard(validateApiKey);
    const ctx = makeContext({ authorization: 'Bearer valid-token' });

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(execute).toHaveBeenCalledWith('valid-token');
  });

  it('retorna 401 quando Bearer é enviado mas inválido (sem fallback para x-api-key)', async () => {
    const execute = vi.fn(async () => null);
    const validateApiKey = { execute } as unknown as ValidateApiKeyUseCase;
    const guard = new McpApiKeyGuard(validateApiKey);
    const ctx = makeContext({
      authorization: 'Bearer bad-token',
      'x-api-key': 'env-secret-key',
    });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('permite acesso via x-api-key quando não há Bearer', async () => {
    const execute = vi.fn(async () => null);
    const validateApiKey = { execute } as unknown as ValidateApiKeyUseCase;
    const guard = new McpApiKeyGuard(validateApiKey);
    const ctx = makeContext({ 'x-api-key': 'env-secret-key' });

    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });

  it('retorna 401 quando não há Bearer nem x-api-key válido', async () => {
    const execute = vi.fn(async () => null);
    const validateApiKey = { execute } as unknown as ValidateApiKeyUseCase;
    const guard = new McpApiKeyGuard(validateApiKey);
    const ctx = makeContext({ 'x-api-key': 'wrong-key' });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
