-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "agent_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "agent_trigger_type" AS ENUM ('MANUAL', 'CRON');

-- CreateTable
CREATE TABLE "agents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "instructions" TEXT NOT NULL,
    "status" "agent_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agents_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agent_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "trigger_type" "agent_trigger_type" NOT NULL DEFAULT 'MANUAL',
    "cron_expression" VARCHAR(120),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "model" VARCHAR(120),
    "temperature" DOUBLE PRECISION,
    "max_tokens" INTEGER,
    "settings" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agents_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agents_name_key" ON "agents"("name");

-- CreateIndex
CREATE INDEX "agents_status_idx" ON "agents"("status");

-- CreateIndex
CREATE INDEX "agents_created_at_idx" ON "agents"("created_at");

-- CreateIndex
CREATE INDEX "agents_configs_agent_id_is_active_idx" ON "agents_configs"("agent_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "agents_configs_agent_id_version_key" ON "agents_configs"("agent_id", "version");

-- AddForeignKey
ALTER TABLE "agents_configs" ADD CONSTRAINT "agents_configs_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Garantia no banco: no máximo uma configuração ativa por agente.
-- O Prisma não declara índice único parcial no schema; por isso o SQL manual.
CREATE UNIQUE INDEX "agents_configs_one_active_per_agent"
    ON "agents_configs" ("agent_id")
    WHERE "is_active" = true;

-- Consistência entre trigger e expressão cron.
ALTER TABLE "agents_configs"
    ADD CONSTRAINT "agents_configs_cron_required"
        CHECK ("trigger_type" <> 'CRON' OR "cron_expression" IS NOT NULL),
    ADD CONSTRAINT "agents_configs_manual_without_cron"
        CHECK ("trigger_type" <> 'MANUAL' OR "cron_expression" IS NULL);
