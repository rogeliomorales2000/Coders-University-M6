import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'ak_';
export const API_KEY_TTL_MINUTES_DEFAULT = 15;

/**
 * TTL das API keys em minutos.
 *
 * O padrão é 15 minutos (spec CA-04), mas pode ser ajustado via
 * `API_KEY_TTL_MINUTES` para viabilizar clientes MCP de longa duração
 * (ex.: OpenCode). Valores inválidos caem no padrão.
 */
export function getApiKeyTtlMinutes(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.API_KEY_TTL_MINUTES?.trim();
  if (!raw) return API_KEY_TTL_MINUTES_DEFAULT;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return API_KEY_TTL_MINUTES_DEFAULT;
  }
  return parsed;
}

export function generateApiKeySecret(): {
  secret: string;
  keyPrefix: string;
  keyHash: string;
} {
  const random = randomBytes(32).toString('base64url');
  const secret = `${API_KEY_PREFIX}${random}`;
  const keyPrefix = secret.slice(0, 12); // e.g. ak_ + 8 chars
  const keyHash = hashApiKeySecret(secret);
  return { secret, keyPrefix, keyHash };
}

export function hashApiKeySecret(secret: string): string {
  return createHash('sha256').update(secret, 'utf8').digest('hex');
}
