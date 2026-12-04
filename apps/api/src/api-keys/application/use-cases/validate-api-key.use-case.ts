import type { ApiKeyRepository } from '../../domain/api-key.repository.js';
import { hashApiKeySecret } from '../api-key-crypto.js';

export type ValidatedApiKey = {
  userId: string;
  apiKeyId: string;
};

export class ValidateApiKeyUseCase {
  constructor(private readonly repo: ApiKeyRepository) {}

  async execute(secret: string): Promise<ValidatedApiKey | null> {
    const keyHash = hashApiKeySecret(secret);
    const now = new Date();
    const record = await this.repo.findValidByHash(keyHash, now);
    if (!record) return null;
    // Fire and forget
    void this.repo.touchLastUsed(record.id).catch(() => undefined);
    return { userId: record.userId, apiKeyId: record.id };
  }
}
