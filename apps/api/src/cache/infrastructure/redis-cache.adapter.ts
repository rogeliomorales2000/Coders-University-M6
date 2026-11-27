import { Logger } from '@nestjs/common';
import type { CachePort } from '../domain/cache.port.js';

type RedisClient = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: unknown[]): Promise<unknown>;
  del?(key: string): Promise<unknown>;
  quit?(): Promise<unknown>;
};

export class RedisCacheAdapter implements CachePort {
  private readonly logger = new Logger(RedisCacheAdapter.name);

  constructor(private readonly client: RedisClient) {}

  async get(key: string): Promise<string | null> {
    try {
      const val = await this.client.get(key);
      return val ?? null;
    } catch (err) {
      this.logger.warn(
        `Redis get failed for key prefix rag:cache: ${String(err)}`,
      );
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
    } catch (err) {
      this.logger.warn(`Redis set failed: ${String(err)}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      if (this.client.del) {
        await this.client.del(key);
      }
    } catch (err) {
      this.logger.warn(`Redis delete failed: ${String(err)}`);
    }
  }
}
