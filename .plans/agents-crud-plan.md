# Plano — CRUD de agentes

Spec: [`.specs/agents-crud.md`](../.specs/agents-crud.md)

**Status:** implementado em 2026-11-17. Persistência, módulo NestJS, endpoints REST, integração do Prisma Client, validações e testes unitários/e2e estão concluídos; commits de fechamento pendentes.

## Problema

Antes desta entrega, o `apps/api` era apenas um "Hello World" do NestJS 12. Não havia domínio de agentes, persistência nem endpoints para criar, listar, consultar, atualizar e remover agentes e suas configurações versionadas. O contrato já estava descrito na spec 001 e consumido pelo console web, mas o modo real do frontend continuava bloqueado.

## Abordagem

1. **Fundação de persistência** — PostgreSQL 17 + Prisma ORM 7, schema `public`, tabelas `agents` e `agents_configs`, migração inicial e infraestrutura local (`compose.yaml`).
2. **Integração NestJS** — `PrismaService`, módulo `agents` em camadas `interface`/`application`/`domain`/`infrastructure`, validação Zod via `StandardSchemaValidationPipe`.
3. **Contratos REST** — CRUD de agentes, histórico de configurações e ativação de versão.
4. **Testes** — unitários dos use-cases e validação; e2e com Supertest + PostgreSQL (`DATABASE_URL_E2E`).
5. **Fechamento** — portões de QA, documentação, ADR e commit.

## Passos de implementação

### Fase 1 — Fundação de persistência (concluída)

- [x] Instalar `prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1` e `dotenv`.
- [x] Criar `apps/api/prisma/schema.prisma` com enums, modelos, FKs, índices e timestamps.
- [x] Criar `apps/api/prisma.config.ts` (Prisma 7) e `apps/api/.env.example`.
- [x] Gerar a migração inicial em `apps/api/prisma/migrations/20261113000000_init/`.
- [x] Incluir SQL manual para o índice único parcial de configuração ativa e os checks de cron.
- [x] Criar `compose.yaml` (PostgreSQL 17) e `infra/postgres/init/01-create-test-db.sql` (`agents_test`).
- [x] Adicionar scripts `db:generate`, `db:migrate`, `db:deploy`, `db:studio`, `check-types`; `build` roda `prisma generate`.
- [x] Validar a migração e as invariantes em um PostgreSQL real (Prisma Postgres local) e rodar `lint`, `check-types`, `build` e `test` do `api`.

### Fase 2 — Aplicação (concluída)

- [x] `PrismaService` com `@prisma/adapter-pg`, desligamento no shutdown e falha clara sem `DATABASE_URL`.
- [x] Módulo `agents` com camadas `interface`/`application`/`domain`/`infrastructure`.
- [x] Casos de uso: criar, listar, obter, atualizar, remover, criar config, listar configs e ativar config.
- [x] Schemas Zod e `StandardSchemaValidationPipe`; mapeamento de erros `400`/`404`/`409`.
- [x] Repositórios Prisma e transações para versionamento/ativação.
- [x] Testes unitários e e2e com PostgreSQL.

### Fase 3 — Fechamento (concluída, commits pendentes)

- [x] Rodar os portões de `.docs/QA.md`.
- [x] Atualizar `ARCHITECTURE.md`, `DEVELOPMENT.md` e `INDEX.md`.
- [x] Registrar ADR de persistência.
- [ ] Commit no padrão Conventional Commits.

## Critérios de aceite

Cobrir CA-01..CA-15 da spec. O CRUD foi concluído e validado:

- **CA-11** — tabelas `agents`/`agents_configs`, FKs, índices e índice único parcial criados e validados no banco.
- **CA-14** — `lint`, `check-types`, `test`, `test:e2e` e `build` do `api` passando.
- Os demais critérios foram cobertos pelos endpoints, schemas, use-cases e testes e2e.

## Decisões (Q&As da `feature-concept`)

- PostgreSQL + Prisma ORM + Prisma Migrate, schema `public`.
- Relação `agents` 1:N `agents_configs`; uma única configuração ativa por agente.
- Trigger `MANUAL` ou `CRON`, com expressão e timezone.
- Sem autenticação nesta entrega; API interna.
- Sem engine de execução ou scheduler nesta spec.
- Sem soft delete; `DELETE` físico com cascata.
- Sem seed obrigatório.

## Riscos

- **Prisma 7 + ESM + NestJS 12:** usar o generator `prisma-client`, saída em `apps/api/src/generated/prisma` e config em `prisma.config.ts`; validar cedo com `build`/`test`.
- **Índice parcial e checks:** não são declarativos no Prisma 7; vivem na migração. Migrações futuras precisam preservá-los.
- **UUIDv4:** `gen_random_uuid()` atende à spec, mas pode causar fragmentação em tabelas grandes; aceitável para o volume interno desta fase.
- **Docker local:** o compose exige o daemon do Docker. Sem ele, é possível validar com `bunx prisma dev`.
- **Transações lentas em banco local:** `PRISMA_TRANSACTION_TIMEOUT_MS` permite elevar o timeout; o e2e usa `30000`.
