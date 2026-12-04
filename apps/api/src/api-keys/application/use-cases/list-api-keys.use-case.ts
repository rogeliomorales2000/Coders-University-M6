import type { ApiKeyRepository } from '../../domain/api-key.repository.js';

export class ListApiKeysUseCase {
  constructor(private readonly repo: ApiKeyRepository) {}

  async execute(userId: string) {
    return this.repo.listByUserId(userId);
  }
}
