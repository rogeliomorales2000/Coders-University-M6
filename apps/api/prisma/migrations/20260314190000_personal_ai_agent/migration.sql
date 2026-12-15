-- Personal AI agent (MVP): user scope + SQL audit + audio assets

ALTER TABLE "conversations" ADD COLUMN "user_id" UUID;
ALTER TABLE "agent_memories" ADD COLUMN "user_id" UUID;

CREATE INDEX "conversations_user_id_updated_at_idx" ON "conversations"("user_id", "updated_at");
CREATE INDEX "agent_memories_user_id_created_at_idx" ON "agent_memories"("user_id", "created_at" DESC);

ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "agent_memories"
  ADD CONSTRAINT "agent_memories_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "personal_sql_operation_type" AS ENUM ('SELECT', 'DML', 'DDL', 'OTHER');
CREATE TYPE "personal_sql_status" AS ENUM ('PENDING_CONFIRMATION', 'APPROVED', 'CANCELED', 'EXECUTED', 'FAILED', 'BLOCKED');
CREATE TYPE "personal_audio_direction" AS ENUM ('INPUT', 'OUTPUT');

CREATE TABLE "personal_sql_audit_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "conversation_id" UUID,
  "sql_text" TEXT NOT NULL,
  "operation_type" "personal_sql_operation_type" NOT NULL,
  "risk_level" VARCHAR(20) NOT NULL,
  "requires_confirmation" BOOLEAN NOT NULL DEFAULT false,
  "confirmed_at" TIMESTAMPTZ(3),
  "status" "personal_sql_status" NOT NULL DEFAULT 'EXECUTED',
  "result_summary" TEXT,
  "error_message" TEXT,
  "duration_ms" INTEGER,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "personal_sql_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "personal_audio_assets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "conversation_id" UUID,
  "direction" "personal_audio_direction" NOT NULL,
  "mime_type" VARCHAR(120) NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  "duration_ms" INTEGER,
  "storage_ref" VARCHAR(500),
  "transcript" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3),
  CONSTRAINT "personal_audio_assets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "personal_sql_audit_logs_user_id_created_at_idx" ON "personal_sql_audit_logs"("user_id", "created_at" DESC);
CREATE INDEX "personal_sql_audit_logs_conversation_id_created_at_idx" ON "personal_sql_audit_logs"("conversation_id", "created_at");
CREATE INDEX "personal_audio_assets_user_id_created_at_idx" ON "personal_audio_assets"("user_id", "created_at" DESC);
CREATE INDEX "personal_audio_assets_conversation_id_created_at_idx" ON "personal_audio_assets"("conversation_id", "created_at");

ALTER TABLE "personal_sql_audit_logs"
  ADD CONSTRAINT "personal_sql_audit_logs_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "personal_sql_audit_logs"
  ADD CONSTRAINT "personal_sql_audit_logs_conversation_id_fkey"
  FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "personal_audio_assets"
  ADD CONSTRAINT "personal_audio_assets_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "personal_audio_assets"
  ADD CONSTRAINT "personal_audio_assets_conversation_id_fkey"
  FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
