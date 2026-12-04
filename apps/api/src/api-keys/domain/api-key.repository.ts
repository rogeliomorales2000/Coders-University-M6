import type { ApiKeyListItem, ApiKeyRecord } from './api-key.js';

export interface ApiKeyRepository {
  countUsableByUserId(userId: string, now: Date): Promise<number>;
  create(data: {
    userId: string;
    name: string | null;
    keyHash: string;
    keyPrefix: string | null;
    expiresAt: Date;
  }): Promise<ApiKeyRecord>;
  listByUserId(userId: string): Promise<ApiKeyListItem[]>;
  findByIdForUser(id: string, userId: string): Promise<ApiKeyRecord | null>;
  revoke(id: string): Promise<ApiKeyRecord>;
  findValidByHash(keyHash: string, now: Date): Promise<ApiKeyRecord | null>;
  touchLastUsed(id: string): Promise<void>;
}

export const API_KEY_REPOSITORY = Symbol('API_KEY_REPOSITORY');
