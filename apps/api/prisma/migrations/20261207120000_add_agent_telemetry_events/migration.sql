-- CreateTable
CREATE TABLE "agent_telemetry_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agent_id" UUID NOT NULL,
    "type" VARCHAR(80) NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_telemetry_events_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "agent_telemetry_events" ADD CONSTRAINT "agent_telemetry_events_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "agent_telemetry_events_agent_id_created_at_idx" ON "agent_telemetry_events"("agent_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "agent_telemetry_events_created_at_idx" ON "agent_telemetry_events"("created_at");
