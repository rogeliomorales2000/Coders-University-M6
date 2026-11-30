-- CreateEnum
CREATE TYPE "rag_document_source_type" AS ENUM ('TEXT', 'FILE');

-- CreateEnum
CREATE TYPE "rag_document_status" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "rag_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source_type" "rag_document_source_type" NOT NULL,
    "title" VARCHAR(200),
    "filename" VARCHAR(255),
    "mime_type" VARCHAR(120),
    "status" "rag_document_status" NOT NULL DEFAULT 'PENDING',
    "error_message" TEXT,
    "chunks_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rag_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rag_chunks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "vector_id" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rag_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rag_documents_created_at_idx" ON "rag_documents"("created_at");

-- CreateIndex
CREATE INDEX "rag_documents_status_idx" ON "rag_documents"("status");

-- CreateIndex
CREATE INDEX "rag_chunks_document_id_idx" ON "rag_chunks"("document_id");

-- CreateIndex
CREATE UNIQUE INDEX "rag_chunks_document_id_chunk_index_key" ON "rag_chunks"("document_id", "chunk_index");

-- AddForeignKey
ALTER TABLE "rag_chunks" ADD CONSTRAINT "rag_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "rag_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
