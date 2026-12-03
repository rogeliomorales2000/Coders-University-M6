import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PrismaRagRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createDocument(data: {
    sourceType: 'TEXT' | 'FILE';
    title?: string | null;
    filename?: string | null;
    mimeType?: string | null;
    status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    errorMessage?: string | null;
    chunksCount?: number;
  }) {
    return this.prisma.ragDocument.create({ data });
  }

  async updateDocument(
    id: string,
    data: Partial<{
      status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
      errorMessage: string | null;
      chunksCount: number;
    }>,
  ) {
    return this.prisma.ragDocument.update({ where: { id }, data });
  }

  async createChunks(
    documentId: string,
    chunks: Array<{ chunkIndex: number; content: string; vectorId: string }>,
  ) {
    if (chunks.length === 0) return;
    await this.prisma.ragChunk.createMany({
      data: chunks.map((c) => ({
        documentId,
        chunkIndex: c.chunkIndex,
        content: c.content,
        vectorId: c.vectorId,
      })),
    });
  }

  async listDocuments(limit: number) {
    return this.prisma.ragDocument.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async getChunksByDocumentId(documentId: string) {
    return this.prisma.ragChunk.findMany({
      where: { documentId },
      orderBy: { chunkIndex: 'asc' },
    });
  }

  async findChunksByIds(ids: string[]) {
    if (ids.length === 0) return [];
    // O payload do Qdrant usa vectorId como chunkId. O id da linha é gerado
    // pelo banco e não aparece no payload.
    return this.prisma.ragChunk.findMany({
      where: { vectorId: { in: ids } },
    });
  }
}
