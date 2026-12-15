import { describe, it, expect } from 'vitest';
import {
  API_KEY_TTL_MINUTES_DEFAULT,
  generateApiKeySecret,
  getApiKeyTtlMinutes,
  hashApiKeySecret,
} from './api-key-crypto.js';

describe('api-key-crypto', () => {
  it('usa 15 minutos como TTL padrão', () => {
    expect(getApiKeyTtlMinutes({})).toBe(API_KEY_TTL_MINUTES_DEFAULT);
    expect(API_KEY_TTL_MINUTES_DEFAULT).toBe(15);
  });

  it('respeita API_KEY_TTL_MINUTES válido', () => {
    expect(getApiKeyTtlMinutes({ API_KEY_TTL_MINUTES: '43200' })).toBe(43200);
  });

  it('cai no padrão quando API_KEY_TTL_MINUTES é inválido', () => {
    expect(getApiKeyTtlMinutes({ API_KEY_TTL_MINUTES: '0' })).toBe(15);
    expect(getApiKeyTtlMinutes({ API_KEY_TTL_MINUTES: '-5' })).toBe(15);
    expect(getApiKeyTtlMinutes({ API_KEY_TTL_MINUTES: 'abc' })).toBe(15);
    expect(getApiKeyTtlMinutes({ API_KEY_TTL_MINUTES: '   ' })).toBe(15);
  });

  it('gera segredo com prefixo ak_ e hash SHA-256 estável', () => {
    const { secret, keyPrefix, keyHash } = generateApiKeySecret();

    expect(secret).toMatch(/^ak_[A-Za-z0-9_-]{43}$/);
    expect(keyPrefix).toBe(secret.slice(0, 12));
    expect(keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashApiKeySecret(secret)).toBe(keyHash);
  });
});
