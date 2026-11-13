---
title: CRUD de agentes
status: rascunho
created: 2026-11-12
updated: 2026-11-12
owner: a definir
type: crud
---

# CRUD de agentes

## 1. Contexto e problema

O objetivo do produto é gerenciar agentes customizados/privados (ver `.docs/BUSNIESS.md`). Hoje, porém, o `apps/api` é apenas um "Hello World" do NestJS 12 e **não existe** domínio de agentes, persistência, ORM nem autenticação (ver `.docs/ARCHITECTURE.md`, seção "Alvo").

Sem uma forma de criar, listar, consultar, atualizar e remover agentes — junto com a configuração de trigger de cada um — não há base para as próximas capacidades do produto (execução manual, agendamento e, futuramente, integração com o Mastra.ai).

Esta spec entrega o **CRUD interno de agentes** no backend, persistido em PostgreSQL, com separação de camadas para permitir uma futura API pública e a futura integração com o Mastra.ai sem reescrever o domínio.

## 2. Objetivo

Disponibilizar endpoints HTTP internos no `apps/api` para gerenciar o ciclo de vida de agentes e do histórico de suas configurações, persistindo tudo no PostgreSQL (schema `public`) via Prisma ORM + Prisma Migrate.

## 3. Escopo

### 3.1 Inclui

- Módulo de domínio `agents` no `apps/api`, com CRUD de agentes.
- Persistência em PostgreSQL via **Prisma ORM + Prisma Migrate**, no schema `public`, com as tabelas `agents` e `agents_configs`.
- Histórico de configurações por agente (1:N), com **no máximo uma configuração ativa por agente**.
- Configuração de trigger por agente: `MANUAL` (padrão) ou `CRON`, com expressão cron e timezone.
- Configuração de modelo/LLM e parâmetros: `model`, `temperature`, `maxTokens` e `settings` (JSONB).
- Validação de entrada com **Zod** via `StandardSchemaValidationPipe`.
- Endpoints REST internos em `/agents` (CRUD + sub-recurso de configurações), sem autenticação nesta entrega.
- Separação em camadas (`interface` / `application` / `domain` / `infrastructure`) e porta para futura integração com o Mastra.ai.
- Infra local de desenvolvimento: `compose.yaml` com PostgreSQL e `.env.example` com `DATABASE_URL`.
- Migração inicial, testes unitários e testes e2e do CRUD.
- Script `check-types` no `apps/api` (`tsc --noEmit`) para o portão da raiz.

### 3.2 Não inclui

- Execução de agentes (manual ou via trigger). O CRUD apenas **armazena** a configuração.
- Agendador cron real (`@nestjs/schedule` não será registrado nesta entrega).
- Webhooks públicos ou qualquer endpoint de integração externa.
- Integração efetiva com o Mastra.ai (sem chamadas externas nesta entrega).
- API pública/versionada, autenticação, autorização, multi-tenancy ou compartilhamento de agentes.
- UI em `apps/web` (o app React + Vite continua "Alvo").
- Versionamento de instruções do agente (apenas configurações são versionadas).
- OpenAPI/Swagger, métricas, tracing ou NestJS Observe.
- Exclusão/anonimização de configurações individuais do histórico (somente via exclusão do agente).
- Soft delete de agentes (será usado `status` para pausar; `DELETE` remove de fato).
- Seed de dados de exemplo.

## 4. Personas e fluxos principais

**Persona:** operador/desenvolvedor que gerencia agentes pela API interna (futuramente pela UI web).

### Fluxo principal — criar e configurar um agente

1. Operador envia `POST /agents` com nome, descrição, instruções e, opcionalmente, a configuração inicial.
2. A API valida o payload, cria o agente (`status=ACTIVE`) e a configuração **versão 1 ativa**. Se o payload não trouxer configuração, cria uma configuração `MANUAL` padrão.
3. A API retorna `201` com o agente e sua configuração ativa.
4. Operador consulta `GET /agents` ou `GET /agents/:id` para conferir os dados.

### Fluxo principal — alterar configuração mantendo histórico

1. Operador envia `POST /agents/:id/configs` com a nova configuração.
2. A API valida, desativa a configuração atualmente ativa e cria a próxima versão ativa (transação).
3. Operador consulta `GET /agents/:id/configs` para ver o histórico.
4. Se necessário, operador reativa uma versão antiga com `POST /agents/:id/configs/:configId/activate`.

### Fluxo principal — pausar/remover

1. Operador envia `PATCH /agents/:id` com `status=INACTIVE` para pausar o agente sem apagar o histórico.
2. Operador envia `DELETE /agents/:id` para remover o agente e, em cascata, todas as suas configurações.

### Estados de erro

- Payload inválido → `400` com mensagens de validação.
- Agente/configuração inexistente → `404`.
- Nome de agente duplicado → `409`.
- Conflito de versão concorrente → `409` (sem corromper o histórico).

## 5. Requisitos funcionais

- **RF-01** — Criar agente com `name`, `description` (opcional), `instructions` e `status` (opcional, default `ACTIVE`), criando também sua configuração versão 1 ativa em uma única transação.
- **RF-02** — Listar agentes com paginação (`page`, `pageSize`) e filtros opcionais por `status`, `triggerType` (da configuração ativa) e busca textual `q` (nome/descrição, case-insensitive). A listagem retorna um **resumo** (sem `instructions`) para evitar payloads grandes.
- **RF-03** — Consultar um agente por `id`, retornando todos os seus dados (incluindo `instructions`) e a configuração ativa.
- **RF-04** — Atualizar os dados cadastrais do agente (`name`, `description`, `instructions`, `status`) sem alterar o histórico de configurações.
- **RF-05** — Remover um agente por `id`, apagando em cascata suas configurações.
- **RF-06** — Criar uma nova versão de configuração para um agente, desativando a anterior e mantendo o histórico.
- **RF-07** — Listar o histórico de configurações de um agente, da versão mais recente para a mais antiga, com paginação.
- **RF-08** — Ativar uma versão específica do histórico, garantindo que apenas ela fique ativa.
- **RF-09** — Expor a configuração ativa nos retornos de agente (detalhe e listagem).
- **RF-10** — Retornar erros com os códigos HTTP e mensagens definidos na seção 8.
- **RF-11** — Acionar a porta `AgentProviderPort` após escritas bem-sucedidas (create/update/delete), usando o `NoopAgentProvider` (sem I/O) nesta entrega.

## 6. Regras de negócio

- **RN-01** — `name` é obrigatório, tem 1–120 caracteres após `trim` e é **único** (comparação exata, case-sensitive, nesta versão). Nome duplicado → `409`.
- **RN-02** — `description` é opcional, com até 2.000 caracteres; string vazia é normalizada para `null`.
- **RN-03** — `instructions` é obrigatório (system prompt), com 1–20.000 caracteres.
- **RN-04** — `status` aceita `ACTIVE` ou `INACTIVE`; default `ACTIVE`. Pausar um agente (`INACTIVE`) não altera a configuração ativa nem o histórico.
- **RN-05** — Todo agente possui exatamente uma configuração ativa após a criação. A configuração é imutável: alterações geram uma nova versão.
- **RN-06** — `version` é inteiro positivo, começa em `1` e é incrementado por agente. O par (`agent_id`, `version`) é único.
- **RN-07** — `triggerType` aceita `MANUAL` (default) ou `CRON`. Webhook externo **não** é aceito nesta versão.
- **RN-08** — Se `triggerType=CRON`, `cronExpression` é obrigatória e deve ser validada pela biblioteca `cron` (`cron.validate`), aceitando expressões de 5 ou 6 campos. Se `triggerType=MANUAL`, `cronExpression` deve ser `null`.
- **RN-09** — `timezone` é opcional, default `UTC`, e deve ser um timezone IANA válido (validado com `Intl.DateTimeFormat`).
- **RN-10** — `model` é opcional (até 120 caracteres); `temperature` é opcional, entre `0` e `2`; `maxTokens` é opcional, inteiro entre `1` e `1.000.000`; `settings` é opcional, objeto JSON de até 16 KB.
- **RN-11** — Ativar uma configuração que já está ativa é idempotente (`200`), sem criar nova versão.
- **RN-12** — Toda operação de escrita que altera a configuração ativa é transacional: a anterior é desativada e a nova é ativada na mesma transação; em falha, nada muda. A criação de versão adquire lock da linha do agente (`SELECT ... FOR UPDATE`) para serializar concorrência e calcular `version = max + 1` com segurança.
- **RN-13** — `DELETE` é físico e em cascata para `agents_configs`. A operação é idempotente apenas no sentido de que um segundo `DELETE` retorna `404`.
- **RN-14** — Nenhuma chamada externa (Mastra.ai ou outra) é feita nesta entrega.

## 7. Modelo de dados

Banco: **PostgreSQL**, schema **`public`**, gerenciado por **Prisma Migrate**. Nomes de tabela em inglês, alinhados ao conceito `agents` (o termo "agentes_configs" citado na entrevista foi interpretado como `agents_configs`).

### 7.1 Tabela `agents`

| Coluna         | Tipo           | Nulo | Default             | Regra                      |
| -------------- | -------------- | ---- | ------------------- | -------------------------- |
| `id`           | `uuid`         | não  | `gen_random_uuid()` | PK                         |
| `name`         | `varchar(120)` | não  | —                   | Único                      |
| `description`  | `text`         | sim  | `null`              | Até 2.000 caracteres       |
| `instructions` | `text`         | não  | —                   | 1–20.000 caracteres        |
| `status`       | `agent_status` | não  | `ACTIVE`            | `ACTIVE` \| `INACTIVE`     |
| `created_at`   | `timestamptz`  | não  | `now()`             | —                          |
| `updated_at`   | `timestamptz`  | não  | `now()`             | Atualizado em cada `PATCH` |

Índices/constraints:

- PK em `id`.
- Unique em `name`.
- Índice em `status` (filtro de listagem).
- Índice em `created_at` (ordenação padrão).

### 7.2 Tabela `agents_configs`

| Coluna            | Tipo                 | Nulo | Default             | Regra                                 |
| ----------------- | -------------------- | ---- | ------------------- | ------------------------------------- |
| `id`              | `uuid`               | não  | `gen_random_uuid()` | PK                                    |
| `agent_id`        | `uuid`               | não  | —                   | FK → `agents.id`, `ON DELETE CASCADE` |
| `version`         | `integer`            | não  | —                   | ≥ 1, único por agente                 |
| `is_active`       | `boolean`            | não  | `true`              | No máximo um `true` por agente        |
| `trigger_type`    | `agent_trigger_type` | não  | `MANUAL`            | `MANUAL` \| `CRON`                    |
| `cron_expression` | `varchar(120)`       | sim  | `null`              | Obrigatória se `trigger_type = CRON`  |
| `timezone`        | `varchar(64)`        | não  | `UTC`               | Timezone IANA válido                  |
| `model`           | `varchar(120)`       | sim  | `null`              | Modelo/LLM                            |
| `temperature`     | `double precision`   | sim  | `null`              | 0–2                                   |
| `max_tokens`      | `integer`            | sim  | `null`              | 1–1.000.000                           |
| `settings`        | `jsonb`              | sim  | `null`              | Objeto JSON, ≤ 16 KB                  |
| `created_at`      | `timestamptz`        | não  | `now()`             | —                                     |
| `updated_at`      | `timestamptz`        | não  | `now()`             | —                                     |

Índices/constraints:

- PK em `id`.
- Unique `(agent_id, version)`.
- Índice em `(agent_id, is_active)`.
- **Índice único parcial** `agents_configs_one_active_per_agent` em `(agent_id) WHERE is_active = true` — garante no banco que só existe uma configuração ativa por agente (criado via SQL na migração, pois o Prisma não declara índice parcial).
- Check `agents_configs_cron_required`: `trigger_type <> 'CRON' OR cron_expression IS NOT NULL`.
- Check `agents_configs_manual_without_cron`: `trigger_type <> 'MANUAL' OR cron_expression IS NULL`.

### 7.3 Enums

- `agent_status`: `ACTIVE`, `INACTIVE`.
- `agent_trigger_type`: `MANUAL`, `CRON`.

### 7.4 Regras de persistência

- `DATABASE_URL` é obrigatória para subir a API e para o Prisma CLI; a aplicação falha no boot com mensagem clara se ela não existir.
- A migração inicial cria enums, tabelas, FKs, índices e checks acima.
- `DELETE /agents/:id` apaga o agente e suas configurações via cascata.
- Não há soft delete nem coluna `deleted_at`.
- Não há dados de seed obrigatórios.

## 8. Contratos/API

Base interna: `http://localhost:8080`. Rotas sem prefixo global. Autenticação: **nenhuma** nesta entrega (não expor publicamente).

Formato de datas: ISO 8601 UTC (`2026-11-12T14:30:00.000Z`). IDs: UUID.

### 8.1 `POST /agents`

Cria agente + configuração v1 ativa.

```json
{
  "name": "Resumidor de reuniões",
  "description": "Resume transcrições de reuniões",
  "instructions": "Você é um assistente que resume reuniões em tópicos objetivos.",
  "status": "ACTIVE",
  "config": {
    "triggerType": "MANUAL",
    "timezone": "America/Sao_Paulo",
    "model": "gpt-4o-mini",
    "temperature": 0.2,
    "maxTokens": 2000,
    "settings": {}
  }
}
```

- `config` é opcional; ausente → `{ "triggerType": "MANUAL", "timezone": "UTC" }`.
- `201` → agente com `activeConfig`.
- `400` → validação; `409` → nome duplicado.

### 8.2 `GET /agents`

Query: `page` (default `1`), `pageSize` (default `20`, máx. `100`), `status`, `triggerType`, `q`.

```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Resumidor de reuniões",
      "description": "Resume transcrições de reuniões",
      "status": "ACTIVE",
      "activeConfig": {
        "id": "uuid",
        "version": 1,
        "isActive": true,
        "triggerType": "MANUAL",
        "cronExpression": null,
        "timezone": "America/Sao_Paulo",
        "model": "gpt-4o-mini",
        "temperature": 0.2,
        "maxTokens": 2000,
        "settings": {},
        "createdAt": "2026-11-12T14:30:00.000Z",
        "updatedAt": "2026-11-12T14:30:00.000Z"
      },
      "createdAt": "2026-11-12T14:30:00.000Z",
      "updatedAt": "2026-11-12T14:30:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 1, "totalPages": 1 }
}
```

- Ordenação padrão: `createdAt desc`.
- `q` busca em `name` e `description` (case-insensitive).
- `triggerType` filtra pela configuração ativa.
- A listagem **não** retorna `instructions`; use `GET /agents/:id` para o texto completo.

### 8.3 `GET /agents/:id`

- `200` → mesmo formato do item de `GET /agents`, **acrescido de `instructions`** (texto completo do system prompt).
- `404` → agente inexistente.

### 8.4 `PATCH /agents/:id`

Corpo parcial com pelo menos um de `name`, `description`, `instructions`, `status`.

```json
{ "name": "Novo nome", "status": "INACTIVE" }
```

- `200` → agente atualizado com `activeConfig`.
- `400` → corpo vazio ou inválido; `404` → inexistente; `409` → nome duplicado.
- Não altera configurações.

### 8.5 `DELETE /agents/:id`

- `204` sem corpo.
- `404` → inexistente.

### 8.6 `POST /agents/:id/configs`

Cria nova versão ativa e desativa a anterior.

```json
{
  "triggerType": "CRON",
  "cronExpression": "0 9 * * 1-5",
  "timezone": "America/Sao_Paulo",
  "model": "gpt-4o",
  "temperature": 0.1,
  "maxTokens": 4000,
  "settings": { "topP": 0.9 }
}
```

- `201` → configuração criada (com `version` incrementada e `isActive=true`).
- `400` → validação; `404` → agente inexistente; `409` → conflito de versão concorrente.
- `triggerType` default `MANUAL`; `timezone` default `UTC`.

### 8.7 `GET /agents/:id/configs`

Query: `page` (default `1`), `pageSize` (default `20`, máx. `100`). Ordenação `version desc`.

```json
{
  "data": [
    {
      "id": "uuid",
      "agentId": "uuid",
      "version": 2,
      "isActive": true,
      "triggerType": "CRON",
      "cronExpression": "0 9 * * 1-5",
      "timezone": "America/Sao_Paulo",
      "model": "gpt-4o",
      "temperature": 0.1,
      "maxTokens": 4000,
      "settings": { "topP": 0.9 },
      "createdAt": "2026-11-12T15:00:00.000Z",
      "updatedAt": "2026-11-12T15:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "total": 2, "totalPages": 1 }
}
```

- `200`; `404` → agente inexistente.

### 8.8 `POST /agents/:id/configs/:configId/activate`

- `200` → configuração agora ativa.
- `404` → agente ou configuração inexistente (ou configuração de outro agente).
- `409` não se aplica: ativar a versão já ativa é idempotente.
- A ativação é transacional: desativa a atual e ativa a escolhida.

### 8.9 Erros

Formato padrão do NestJS:

```json
{
  "statusCode": 400,
  "message": ["name should not be empty"],
  "error": "Bad Request"
}
```

Códigos usados: `400`, `404`, `409`, `500`. Mensagens devem ser legíveis e indicar o campo inválido.

## 9. Arquitetura e organização

O módulo fica em `apps/api/src/agents` e respeita a separação em camadas, preparando a futura API pública e o adapter do Mastra.ai:

```
apps/api/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
└── src/
    ├── prisma/
    │   ├── prisma.module.ts
    │   └── prisma.service.ts
    └── agents/
        ├── agents.module.ts
        ├── domain/
        │   ├── agent.ts
        │   ├── agent-config.ts
        │   └── agent.repository.ts        # porta de persistência
        ├── application/
        │   ├── ports/
        │   │   └── agent-provider.port.ts # futura Mastra.ai
        │   └── use-cases/
        │       ├── create-agent.use-case.ts
        │       ├── list-agents.use-case.ts
        │       ├── get-agent.use-case.ts
        │       ├── update-agent.use-case.ts
        │       ├── delete-agent.use-case.ts
        │       ├── create-agent-config.use-case.ts
        │       ├── list-agent-configs.use-case.ts
        │       └── activate-agent-config.use-case.ts
        ├── infrastructure/
        │   ├── prisma-agent.repository.ts
        │   └── noop-agent.provider.ts     # sem chamadas externas
        └── interface/
            └── http/
                ├── agents.controller.ts
                ├── schemas/
                │   ├── create-agent.schema.ts
                │   ├── update-agent.schema.ts
                │   ├── list-agents.schema.ts
                │   └── agent-config.schema.ts
                └── presenters/
                    └── agent.presenter.ts
```

Regras de dependência:

- `domain` e `application` **não** importam NestJS, Express, Prisma nem Zod.
- `interface/http` conhece HTTP/Zod/Nest e chama os use-cases.
- `infrastructure` implementa as portas (`AgentRepository`, `AgentProvider`) com Prisma/no-op.
- A futura API pública pode reutilizar os mesmos use-cases criando outro controller (`interface/public-api`), sem tocar em regra de negócio.
- A futura integração com o Mastra.ai implementará `AgentProviderPort` em `infrastructure/providers/`. O contrato da porta nesta entrega é:

  ```ts
  export interface AgentProviderPort {
    upsert(snapshot: AgentSnapshot): Promise<void>;
    remove(agentId: string): Promise<void>;
  }
  ```

  Os use-cases de create/update/delete chamam `upsert`/`remove` **após** a persistência local; `NoopAgentProvider` resolve sem I/O. Falhas do provider não revertem a escrita local nesta versão (a futura integração deve usar outbox/retry).

- Imports relativos terminam em `.js` (ESM), conforme `.docs/DEVELOPMENT.md`.
- `PrismaModule` é global e expõe `PrismaService`, que conecta no `onModuleInit` e desconecta no shutdown.

Dependências previstas: `@prisma/client`, `prisma` (dev), `zod`, `cron`. A versão de cada uma deve ser a estável compatível com Node 24/ESM e fixada no `package.json`; seguir a documentação oficial da versão instalada (Prisma pode ter mudanças de geração/config entre majors).

Infra local:

- `compose.yaml` na raiz com PostgreSQL 17, volume persistente, healthcheck e banco `agents` (e `agents_test` para e2e).
- `.env.example` com `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/agents?schema=public` e `DATABASE_URL_E2E=postgresql://postgres:postgres@localhost:5432/agents_test?schema=public`.
- Scripts no `apps/api`: `db:generate`, `db:migrate`, `db:deploy`, `db:studio`, `check-types`.
- `build` executa `prisma generate` antes de `nest build`.

## 10. Requisitos não funcionais

- **Validação:** todo payload/query é validado por schema Zod; nenhum campo desconhecido é aceito (`.strict()`).
- **Consistência:** operações que mudam a configuração ativa são transacionais; o índice único parcial é a garantia final no banco.
- **Performance:** listagens paginadas; `pageSize` máximo 100; consultas usam índices declarados. Volume esperado inicial: centenas de agentes, não milhares.
- **Segurança:** não expor a API publicamente sem autenticação; não logar `instructions`/`settings` em nível `debug` por padrão. Nenhum segredo é retornado nas respostas.
- **Erros:** status HTTP corretos e mensagens por campo; erros inesperados do Prisma são mapeados para `500` sem vazar SQL/stack.
- **ESM/Node:** imports `.js`, Node ≥ 24, TypeScript strict.
- **Observabilidade:** logs padrão do NestJS; nenhuma integração nova de telemetria.
- **Compatibilidade:** sem dependência de `apps/web` (Alvo) nem de itens "Alvo" da arquitetura.

## 11. Critérios de aceite

- **CA-01** — `POST /agents` com payload válido retorna `201`, persiste uma linha em `agents` e uma em `agents_configs` com `version=1` e `is_active=true`.
- **CA-02** — `POST /agents` sem `config` cria configuração `MANUAL`/`UTC`, ativa, versão 1.
- **CA-03** — `GET /agents` retorna a lista paginada com `meta` correto, sem `instructions`, e respeita `status`, `triggerType` e `q`.
- **CA-04** — `GET /agents/:id` retorna o agente com `activeConfig`; id inexistente retorna `404`.
- **CA-05** — `PATCH /agents/:id` atualiza apenas os campos enviados, altera `updated_at` e não cria nova configuração.
- **CA-06** — `POST /agents/:id/configs` cria versão `N+1` ativa, mantém a anterior no histórico com `is_active=false` e não permite duas ativas para o mesmo agente.
- **CA-07** — `GET /agents/:id/configs` lista o histórico em `version desc` com paginação.
- **CA-08** — `POST /agents/:id/configs/:configId/activate` troca a configuração ativa; reativar a já ativa retorna `200` e não cria versão.
- **CA-09** — `DELETE /agents/:id` retorna `204` e remove o agente e suas configurações (cascata); novo `GET`/`DELETE` retorna `404`.
- **CA-10** — Nome duplicado retorna `409`; demais validações (nome/instruções vazios, limites de tamanho, `temperature` fora de 0–2, `maxTokens` inválido, `cronExpression` ausente/inválida para `CRON`, `cronExpression` presente para `MANUAL`, timezone inválido, campo desconhecido) retornam `400`.
- **CA-11** — O banco contém apenas as tabelas `agents` e `agents_configs` no schema `public` (além das tabelas internas do Prisma), com o índice único parcial de configuração ativa ativo.
- **CA-12** — Nenhuma chamada externa é feita durante o CRUD (o Mastra.ai não é acionado); `NoopAgentProvider` é o provider registrado e é acionado nos fluxos de create/update/delete.
- **CA-13** — Testes unitários dos use-cases e de validação passam; testes e2e cobrem criar, listar, consultar, atualizar, versionar config, ativar versão e remover.
- **CA-14** — `bun run --filter=api lint`, `bun run --filter=api check-types`, `bun run --filter=api test`, `bun run --filter=api test:e2e` e `bun run --filter=api build` passam.
- **CA-15** — Subir com `DATABASE_URL` ausente falha com mensagem clara; com `compose.yaml` + `.env` a API sobe e responde ao CRUD.

## 12. Testes e QA

### Unitários (Vitest)

- Use-cases com repositório fake em memória: criar, listar, obter, atualizar, remover, criar config, listar configs, ativar config.
- Validação Zod: cada regra de RN-01 a RN-10, incluindo cron e timezone.
- Invariante de versão: nova config incrementa versão e desativa a anterior.
- `NoopAgentProvider.upsert/remove` é chamado nos use-cases correspondentes, sem I/O, com o snapshot esperado.

### E2E (Vitest + Supertest + PostgreSQL)

- Fluxo completo: criar → listar → detalhar → atualizar → criar config v2 → ativar v1 → remover.
- Casos de erro: `400`, `404`, `409`.
- Invariante no banco: `SELECT count(*) FROM agents_configs WHERE agent_id = $1 AND is_active = true` retorna `1`.
- Banco de teste: `DATABASE_URL_E2E`, com `prisma migrate deploy` no setup e limpeza das tabelas entre testes.

### Portões de QA (`.docs/QA.md`)

```sh
bun run lint
bun run check-types
bun run format
bun run --filter=api test
bun run --filter=api test:e2e
bun run build
```

## 13. Riscos e dependências

- **Mastra.ai — API/SDK a confirmar:** a integração está fora de escopo, então o risco não bloqueia esta entrega. Antes da spec de integração, confirmar a versão do Mastra, o formato de configuração de agentes (instructions/model/tools) e a estratégia de sincronização.
- **Prisma + ESM + NestJS 12:** versões recentes do Prisma podem exigir configuração de geração/ESM diferente. Mitigação: seguir a documentação da versão instalada e validar com `build`/`test` cedo.
- **PostgreSQL local/CI:** e2e depende de um Postgres disponível. Mitigação: `compose.yaml` + `DATABASE_URL_E2E` documentados; sem banco, o teste falha com mensagem explícita.
- **Índice único parcial:** não é declarativo no Prisma; precisa de SQL na migração. Mitigação: teste e2e e inspeção `\d agents_configs`.
- **Cron sem scheduler:** a expressão é validada, mas nada executa ainda. É intencional; a spec de execução/agendamento consumirá esses dados.
- **Sem autenticação:** a API não deve ser exposta publicamente. É uma decisão consciente do MVP interno.
- **`check-types` ausente hoje:** será adicionado ao `apps/api`; sem ele o portão da raiz não checa nada.
- **Item "Alvo":** `apps/web` não existe; nada nesta spec depende dele.

## 14. Decisões e Q&As

### Entrevista (`feature-concept`)

1. **Escopo inicial:** API no backend (NestJS), sem UI. `apps/web` continua fora.
2. **Mastra.ai:** CRUD local agora; integração futura. Sem chamadas externas nesta spec. Foi criada a porta `AgentProviderPort` e um `NoopAgentProvider` para o encaixe futuro.
3. **Persistência:** PostgreSQL + **Prisma ORM + Prisma Migrate**, schema `public`, tabelas `agents` e `agents_configs`.
4. **Relação:** `agents` 1:N `agents_configs`, com histórico de versões e uma única configuração ativa por agente.
5. **Trigger:** apenas um por agente. Nesta versão: `MANUAL` (execução via interface/endpoint no futuro) ou `CRON` (execução automática no futuro). Webhooks públicos e integrações externas ficam fora.
6. **Execução manual:** fora desta spec. O CRUD apenas configura.
7. **Campos:** nome, descrição, instruções, status ativo/inativo; configuração com modelo/LLM e parâmetros; timestamps de auditoria.
8. **API/validação:** REST + Zod via `StandardSchemaValidationPipe`, sem autenticação nesta entrega.
9. **Separação de interface:** camadas `interface`/`application`/`domain`/`infrastructure` para permitir uma futura API pública sem duplicar regra de negócio.

### Defaults aceitos

- Sem `config` no create → `MANUAL` + `UTC`, versão 1.
- `DELETE` físico com cascata (pausar é `status=INACTIVE`).
- Unicidade de `name` case-sensitive nesta versão.
- Configurações imutáveis: alteração = nova versão.
- Sem seed; sem soft delete; sem OpenAPI; sem auth.

### Questões em aberto (não bloqueiam esta spec)

- Obter a documentação da API/SDK do **Mastra.ai** (versão, formato de agente e autenticação) para a spec de integração.
- Definir, na spec de execução, como a `cronExpression` e o `timezone` serão consumidos e qual biblioteca de scheduler será usada.
- Definir, na spec de UI, se a edição de agente + configuração será um único formulário (duas chamadas) ou um endpoint composto.

## 15. Referências

- `.docs/ARCHITECTURE.md` — stack, "Alvo" e ausência de persistência.
- `.docs/BUSNIESS.md` — domínio de agentes.
- `.docs/RULES.md` — ciclo de specs, planos, ADRs.
- `.docs/QA.md` — portões de qualidade.
- `.docs/DEVELOPMENT.md` — convenções ESM, comandos e portas.
- `apps/api/AGENTS.md` — pacotes first-party do Nest, validação Standard Schema.
- `.agents/skills/feature-concept/SKILL.md` — entrevista de requisitos.
