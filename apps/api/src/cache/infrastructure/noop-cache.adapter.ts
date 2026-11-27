import type { CachePort } from '../domain/cache.port.js';

export class NoopCacheAdapter implements CachePort {
  async get(_key: string): Promise<string | null> {
    return null;
  }

  async set(_key: string, _value: string, _ttlSeconds?: number): Promise<void> {
    // no-op
  }

  async delete(_key: string): Promise<void> {
    // no-op
  }
}
