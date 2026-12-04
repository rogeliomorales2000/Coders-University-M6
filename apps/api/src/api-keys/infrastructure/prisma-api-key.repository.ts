import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ApiKeyListItem, ApiKeyRecord } from '../domain/api-key.js';
import type { ApiKeyRepository } from '../domain/api-key.repository.js';

@Injectable()
export class PrismaApiKeyRepository implements ApiKeyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async countUsableByUserId(userId: string, now: Date): Promise<number> {
    return this.prisma.apiKey.count({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });
  }

  async create(data: {
    userId: string;
    name: string | null;
    keyHash: string;
    keyPrefix: string | null;
    expiresAt: Date;
  }): Promise<ApiKeyRecord> {
    const row = await this.prisma.apiKey.create({ data });
    return this.toRecord(row);
  }

  async listByUserId(userId: string): Promise<ApiKeyListItem[]> {
    const rows = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      keyPrefix: r.keyPrefix,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      revokedAt: r.revokedAt,
      lastUsedAt: r.lastUsedAt,
    }));
  }

  async findByIdForUser(
    id: string,
    userId: string,
  ): Promise<ApiKeyRecord | null> {
    const row = await this.prisma.apiKey.findFirst({
      where: { id, userId },
    });
    return row ? this.toRecord(row) : null;
  }

  async revoke(id: string): Promise<ApiKeyRecord> {
    const row = await this.prisma.apiKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return this.toRecord(row);
  }

  async findValidByHash(
    keyHash: string,
    now: Date,
  ): Promise<ApiKeyRecord | null> {
    const row = await this.prisma.apiKey.findFirst({
      where: {
        keyHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });
    return row ? this.toRecord(row) : null;
  }

  async touchLastUsed(id: string): Promise<void> {
    await this.prisma.apiKey.update({
      where: { id },
      data: { lastUsedAt: new Date() },
    });
  }

  private toRecord(row: {
    id: string;
    userId: string;
    name: string | null;
    keyHash: string;
    keyPrefix: string | null;
    createdAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
    lastUsedAt: Date | null;
  }): ApiKeyRecord {
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      keyHash: row.keyHash,
      keyPrefix: row.keyPrefix,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      lastUsedAt: row.lastUsedAt,
    };
  }
}
