import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'ak_';
export const API_KEY_TTL_MINUTES = 15;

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
