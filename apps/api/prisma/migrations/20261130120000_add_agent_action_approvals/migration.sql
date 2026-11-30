-- AlterTable
ALTER TABLE "agents_configs" ADD COLUMN "require_approval" BOOLEAN NOT NULL DEFAULT false;

-- CreateEnum
CREATE TYPE "agent_action_approval_type" AS ENUM ('MCP_TOOL_CALL', 'INTERNAL_TOOL', 'AGENT_DELEGATION');

-- CreateEnum
CREATE TYPE "agent_action_approval_status" AS ENUM ('PENDING', 'APPROVED', 'DENIED', 'EXECUTED', 'FAILED', 'CANCELED');

-- CreateTable
CREATE TABLE "agent_action_approval_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "message_id" UUID,
    "type" "agent_action_approval_type" NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "agent_action_approval_status" NOT NULL DEFAULT 'PENDING',
    "requested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(3),
    "decided_by" VARCHAR(120),
    "result" JSONB,
    "error_message" TEXT,
    "duration_ms" INTEGER,

    CONSTRAINT "agent_action_approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agent_action_approval_requests_conversation_id_status_idx" ON "agent_action_approval_requests"("conversation_id", "status");

-- CreateIndex
CREATE INDEX "agent_action_approval_requests_agent_id_requested_at_idx" ON "agent_action_approval_requests"("agent_id", "requested_at");

-- AddForeignKey
ALTER TABLE "agent_action_approval_requests" ADD CONSTRAINT "agent_action_approval_requests_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_action_approval_requests" ADD CONSTRAINT "agent_action_approval_requests_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
