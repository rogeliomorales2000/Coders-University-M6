import { describe, it, expect, vi } from 'vitest';
import type { Mocked } from 'vitest';
import {
  ApiKeyAlreadyRevokedError,
  ApiKeyLimitExceededError,
  ApiKeyNotFoundError,
} from '../../domain/api-key.errors.js';
import type { ApiKeyListItem, ApiKeyRecord } from '../../domain/api-key.js';
import type { ApiKeyRepository } from '../../domain/api-key.repository.js';
import { CreateApiKeyUseCase } from './create-api-key.use-case.js';
import { ListApiKeysUseCase } from './list-api-keys.use-case.js';
import { RevokeApiKeyUseCase } from './revoke-api-key.use-case.js';
import { ValidateApiKeyUseCase } from './validate-api-key.use-case.js';
import { hashApiKeySecret } from '../api-key-crypto.js';

const now = new Date('2026-03-06T12:00:00.000Z');

function makeRecord(overrides: Partial<ApiKeyRecord> = {}): ApiKeyRecord {
  return {
    id: 'key-1',
    userId: 'user-1',
    name: 'test-key',
    keyHash: 'hash123',
    keyPrefix: 'ak_abc12345',
    createdAt: now,
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
    revokedAt: null,
    lastUsedAt: null,
    ...overrides,
  };
}

function makeListItem(overrides: Partial<ApiKeyListItem> = {}): ApiKeyListItem {
  return {
    id: 'key-1',
    name: 'test-key',
    keyPrefix: 'ak_abc12345',
    createdAt: now,
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
    revokedAt: null,
    lastUsedAt: null,
    ...overrides,
  };
}

type MockedRepo = Mocked<ApiKeyRepository>;

class FakeRepo implements ApiKeyRepository {
  countUsableByUserId: MockedRepo['countUsableByUserId'] = vi.fn(async () => 0);
  create: MockedRepo['create'] = vi.fn(async (data) =>
    makeRecord({
      userId: data.userId,
      name: data.name,
      keyHash: data.keyHash,
      keyPrefix: data.keyPrefix,
      expiresAt: data.expiresAt,
    }),
  );
  listByUserId: MockedRepo['listByUserId'] = vi.fn(async () => [
    makeListItem(),
  ]);
  findByIdForUser: MockedRepo['findByIdForUser'] = vi.fn(async () =>
    makeRecord(),
  );
  revoke: MockedRepo['revoke'] = vi.fn(async () =>
    makeRecord({ revokedAt: new Date() }),
  );
  findValidByHash: MockedRepo['findValidByHash'] = vi.fn(async () =>
    makeRecord(),
  );
  touchLastUsed: MockedRepo['touchLastUsed'] = vi.fn(async () => undefined);
}

describe('API keys use-cases', () => {
  describe('CreateApiKeyUseCase', () => {
    it('cria uma API key quando abaixo do limite', async () => {
      const repo = new FakeRepo();
      repo.countUsableByUserId.mockResolvedValue(0);
      const useCase = new CreateApiKeyUseCase(repo);

      const result = await useCase.execute({
        userId: 'user-1',
        name: 'My Key',
      });

      expect(result.secret).toMatch(/^ak_/);
      expect(repo.create).toHaveBeenCalledTimes(1);
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          name: 'My Key',
        }),
      );
    });

    it('lança erro quando o limite de 10 chaves utilizáveis é atingido', async () => {
      const repo = new FakeRepo();
      repo.countUsableByUserId.mockResolvedValue(10);
      const useCase = new CreateApiKeyUseCase(repo);

      await expect(
        useCase.execute({ userId: 'user-1' }),
      ).rejects.toBeInstanceOf(ApiKeyLimitExceededError);
      expect(repo.create).not.toHaveBeenCalled();
    });
  });

  describe('ListApiKeysUseCase', () => {
    it('lista chaves do usuário', async () => {
      const repo = new FakeRepo();
      const useCase = new ListApiKeysUseCase(repo);

      const result = await useCase.execute('user-1');

      expect(repo.listByUserId).toHaveBeenCalledWith('user-1');
      expect(result).toHaveLength(1);
    });
  });

  describe('RevokeApiKeyUseCase', () => {
    it('revoga uma chave existente e não revogada', async () => {
      const repo = new FakeRepo();
      repo.findByIdForUser.mockResolvedValue(makeRecord({ revokedAt: null }));
      const useCase = new RevokeApiKeyUseCase(repo);

      await useCase.execute('user-1', 'key-1');

      expect(repo.revoke).toHaveBeenCalledWith('key-1');
    });

    it('lança ApiKeyNotFoundError quando não existe para o usuário', async () => {
      const repo = new FakeRepo();
      repo.findByIdForUser.mockResolvedValue(null);
      const useCase = new RevokeApiKeyUseCase(repo);

      await expect(useCase.execute('user-1', 'key-1')).rejects.toBeInstanceOf(
        ApiKeyNotFoundError,
      );
      expect(repo.revoke).not.toHaveBeenCalled();
    });

    it('lança ApiKeyAlreadyRevokedError quando já revogada', async () => {
      const repo = new FakeRepo();
      repo.findByIdForUser.mockResolvedValue(
        makeRecord({ revokedAt: new Date() }),
      );
      const useCase = new RevokeApiKeyUseCase(repo);

      await expect(useCase.execute('user-1', 'key-1')).rejects.toBeInstanceOf(
        ApiKeyAlreadyRevokedError,
      );
      expect(repo.revoke).not.toHaveBeenCalled();
    });
  });

  describe('ValidateApiKeyUseCase', () => {
    it('retorna userId e apiKeyId para segredo válido', async () => {
      const repo = new FakeRepo();
      const secret = 'ak_testsecret';
      const expectedHash = hashApiKeySecret(secret);
      repo.findValidByHash.mockResolvedValue(
        makeRecord({ keyHash: expectedHash, userId: 'user-42', id: 'key-99' }),
      );
      const useCase = new ValidateApiKeyUseCase(repo);

      const result = await useCase.execute(secret);

      expect(repo.findValidByHash).toHaveBeenCalledWith(
        expectedHash,
        expect.any(Date),
      );
      expect(result).toEqual({ userId: 'user-42', apiKeyId: 'key-99' });
    });

    it('retorna null quando chave inválida/expirada/revogada (repo retorna null)', async () => {
      const repo = new FakeRepo();
      repo.findValidByHash.mockResolvedValue(null);
      const useCase = new ValidateApiKeyUseCase(repo);

      const result = await useCase.execute('ak_invalid');

      expect(result).toBeNull();
    });
  });
});
