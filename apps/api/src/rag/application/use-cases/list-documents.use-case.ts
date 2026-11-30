import type { PrismaRagRepository } from '../../infrastructure/prisma-rag.repository.js';

export class ListDocumentsUseCase {
  constructor(private readonly repo: PrismaRagRepository) {}

  async execute(limit: number) {
    const docs = await this.repo.listDocuments(limit);
    return docs.map((d) => ({
      id: d.id,
      sourceType: d.sourceType,
      title: d.title,
      filename: d.filename,
      status: d.status,
      chunksCount: d.chunksCount,
      errorMessage: d.errorMessage,
      createdAt: d.createdAt,
    }));
  }
}
