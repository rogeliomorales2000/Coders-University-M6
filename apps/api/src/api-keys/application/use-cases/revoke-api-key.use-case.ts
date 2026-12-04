import {
  ApiKeyAlreadyRevokedError,
  ApiKeyNotFoundError,
} from '../../domain/api-key.errors.js';
import type { ApiKeyRepository } from '../../domain/api-key.repository.js';

export class RevokeApiKeyUseCase {
  constructor(private readonly repo: ApiKeyRepository) {}

  async execute(userId: string, apiKeyId: string) {
    const existing = await this.repo.findByIdForUser(apiKeyId, userId);
    if (!existing) {
      throw new ApiKeyNotFoundError();
    }
    if (existing.revokedAt) {
      throw new ApiKeyAlreadyRevokedError();
    }
    return this.repo.revoke(apiKeyId);
  }
}
