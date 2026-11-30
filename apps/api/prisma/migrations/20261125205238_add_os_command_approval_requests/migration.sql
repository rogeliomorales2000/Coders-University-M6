-- CreateEnum
CREATE TYPE "os_command_status" AS ENUM ('PENDING', 'APPROVED', 'DENIED', 'EXECUTED', 'FAILED', 'CANCELED');

-- CreateTable
CREATE TABLE "os_command_approval_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "message_id" UUID,
    "command" TEXT NOT NULL,
    "reason" TEXT,
    "status" "os_command_status" NOT NULL DEFAULT 'PENDING',
    "requested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(3),
    "decided_by" VARCHAR(120),
    "exit_code" INTEGER,
    "stdout" TEXT,
    "stderr" TEXT,
    "error_message" TEXT,
    "duration_ms" INTEGER,
    "cwd_used" VARCHAR(500),
    "timeout_ms" INTEGER,

    CONSTRAINT "os_command_approval_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "os_command_approval_requests_conversation_id_status_idx" ON "os_command_approval_requests"("conversation_id", "status");

-- CreateIndex
CREATE INDEX "os_command_approval_requests_agent_id_requested_at_idx" ON "os_command_approval_requests"("agent_id", "requested_at");

-- AddForeignKey
ALTER TABLE "os_command_approval_requests" ADD CONSTRAINT "os_command_approval_requests_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "os_command_approval_requests" ADD CONSTRAINT "os_command_approval_requests_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
