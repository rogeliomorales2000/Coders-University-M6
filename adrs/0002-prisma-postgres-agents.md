# ADR 0002 — Persistência de agentes com PostgreSQL + Prisma 7

- **Status:** aceito
- **Data:** 2026-11-13
- **Spec:** [`.specs/agents-crud.md`](../.specs/agents-crud.md)

## Contexto

A spec 001 define PostgreSQL + Prisma como persistência do CRUD de agentes, mas o `apps/api` ainda não tinha schema, migração, configuração do Prisma nem infraestrutura local. O console web da spec 002 depende desse contrato para sair do modo mock.

## Decisão

1. Usar **PostgreSQL 17** e **Prisma ORM 7.10.1** (versão estável), com schema `public` e tabelas `agents` e `agents_configs`.
2. Adotar o generator **`prisma-client`** (Prisma 7), com saída em `apps/api/src/generated/prisma` — ignorada pelo Git e dentro de `rootDir: src` para ser compilada pelo Nest.
3. Configurar o CLI em `apps/api/prisma.config.ts`, carregando `.env` via `dotenv/config` e usando `process.env.DATABASE_URL ?? ""` para permitir `prisma generate` sem banco.
4. Manter a migração inicial versionada em `apps/api/prisma/migrations/20261113000000_init/`, incluindo:
   - enums `agent_status` e `agent_trigger_type`;
   - tabelas, PKs, unique de `name`, unique `(agent_id, version)`, índices e FK com `ON DELETE CASCADE`;
   - índice único parcial `agents_configs_one_active_per_agent`;
   - checks `agents_configs_cron_required` e `agents_configs_manual_without_cron`.
5. Subir PostgreSQL local via `compose.yaml` na raiz, com o banco `agents` e o banco de testes `agents_test` criado por `infra/postgres/init/01-create-test-db.sql`.
6. Rodar `prisma generate` no `build` do `api` e expor os scripts `db:generate`, `db:migrate`, `db:deploy` e `db:studio`. Adicionar `check-types` ao workspace.
7. Incluir `generated/**` nos `outputs` da task `build` do Turborepo.

## Consequências

- **Positivas:** o contrato de dados da spec 001 existe e foi validado em PostgreSQL; o CRUD, as configurações versionadas e o chat usam o mesmo schema; o schema e as migrações ficam versionados e reproduzíveis; o banco de testes tem infraestrutura declarada.
- **Negativas:** o compose exige Docker; o desenvolvimento sem Docker depende de um PostgreSQL local alternativo (por exemplo, `prisma dev`).
- **Riscos:** o índice parcial e os checks são SQL manual (Prisma 7 não os declara); migrações futuras devem preservá-los. UUIDv4 (`gen_random_uuid()`) atende à spec, mas não é a melhor escolha para tabelas grandes.
- **Mitigação:** validar as migrações e invariantes em PostgreSQL, manter as migrações como fonte de verdade e documentar os comandos em `DEVELOPMENT.md`.

## Alternativas consideradas

- **TypeORM/Drizzle/Mongoose/Sequelize (first-party do Nest):** válidos, mas a spec 001 já decidiu Prisma; trocar agora aumentaria o retrabalho.
- **Prisma 8 RC:** descartado por ser release candidate; a fundação fica na linha estável 7.x.
- **Índice parcial e checks apenas na aplicação:** mais simples, porém deixaria brechas para violações fora do fluxo da API; o banco passa a garantir as invariantes críticas.

## Referências

- [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma) — modelos e enums.
- [`apps/api/prisma/migrations/20261113000000_init/migration.sql`](../apps/api/prisma/migrations/20261113000000_init/migration.sql) — DDL inicial.
- [`compose.yaml`](../compose.yaml) — PostgreSQL local.
- [`.docs/DEVELOPMENT.md`](../.docs/DEVELOPMENT.md) — comandos e variáveis de ambiente.
