import { ApiKeyLimitExceededError } from '../../domain/api-key.errors.js';
import type { ApiKeyRepository } from '../../domain/api-key.repository.js';
import {
  generateApiKeySecret,
  getApiKeyTtlMinutes,
} from '../api-key-crypto.js';

export type CreateApiKeyInput = {
  userId: string;
  name?: string | null;
};

export type CreateApiKeyResult = {
  id: string;
  name: string | null;
  keyPrefix: string | null;
  createdAt: Date;
  expiresAt: Date;
  secret: string;
};

export class CreateApiKeyUseCase {
  constructor(private readonly repo: ApiKeyRepository) {}

  async execute(input: CreateApiKeyInput): Promise<CreateApiKeyResult> {
    const now = new Date();
    const usableCount = await this.repo.countUsableByUserId(input.userId, now);
    if (usableCount >= 10) {
      throw new ApiKeyLimitExceededError();
    }

    const { secret, keyPrefix, keyHash } = generateApiKeySecret();
    const expiresAt = new Date(
      now.getTime() + getApiKeyTtlMinutes() * 60 * 1000,
    );

    const record = await this.repo.create({
      userId: input.userId,
      name: input.name?.trim() || null,
      keyHash,
      keyPrefix,
      expiresAt,
    });

    return {
      id: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      secret,
    };
  }
}
