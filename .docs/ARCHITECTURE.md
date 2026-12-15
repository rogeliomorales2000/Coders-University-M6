# ARCHITECTURE.md

Documento de arquitetura do monorepo. Descreve **o que existe hoje (Implementado)** e **o que está planejado (Alvo)**. Regra de ouro: **nunca trate um item "Alvo" como existente** — confirme no código antes de assumir.

## 1. Propósito

Plataforma para **gerenciar agentes customizados/personalizados/privados**: criar, executar, atualizar e verificar agentes. O domínio está detalhado em [`BUSNIESS.md`](./BUSNIESS.md).

## 2. Stack

| Camada          | Tecnologia                                                                                  | Estado       |
| --------------- | ------------------------------------------------------------------------------------------- | ------------ |
| Monorepo        | Turborepo `^2.11.11`                                                                        | Implementado |
| Package manager | Bun `1.4.2` (workspaces)                                                                    | Implementado |
| Runtime         | Node.js `>=24`                                                                              | Implementado |
| Linguagem       | TypeScript (`7.0.2` na raiz, `^6.0.2` no `api`)                                             | Implementado |
| Backend         | NestJS 12 (ESM, `@nestjs/platform-express`)                                                 | Implementado |
| Frontend        | React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui                                             | Implementado |
| Testes          | Vitest (api/web) + Playwright (web)                                                         | Implementado |
| Lint            | oxlint (type-aware) + oxlint-tsgolint                                                       | Implementado |
| Formatação      | Prettier                                                                                    | Implementado |
| Banco           | PostgreSQL 17 + Prisma 7.10.1                                                               | Implementado |
| Chat/LLM        | LangChain + `@langchain/ollama` + Ollama; Vercel AI SDK apenas no roteamento do chat global | Implementado |
| Cliente MCP     | `@modelcontextprotocol/client` v2 (SSE/HTTP)                                                | Implementado |

## 3. Estrutura de workspaces

```
my-turborepo/
├── apps/
│   ├── api/                       # NestJS 12 (ESM) — "api"
│   │   ├── prisma/                # schema, migrações e SQL manual (PostgreSQL)
│   │   ├── src/
│   │   │   ├── agents/            # CRUD de agentes, configs versionadas e memórias (agent_memories)
│   │   │   ├── chat/              # conversas, mensagens, stream SSE; guardrails + memória hard/soft no prompt
│   │   │   ├── prisma/            # PrismaService e PrismaModule
│   │   │   ├── common/            # filtro global de exceções de domínio
│   │   │   └── generated/prisma/  # Prisma Client gerado (ignorado pelo Git)
│   │   ├── test/                  # testes e2e (Vitest, vitest.config.e2e.ts)
│   │   ├── prisma.config.ts       # configuração do Prisma CLI
│   │   ├── .env.example           # PORT, DATABASE_URL(_E2E), OLLAMA_*
│   │   ├── nest-cli.json
│   │   └── package.json
│   └── web/                       # React + Vite — "web" (Agents Studio)
│       ├── src/
│       │   ├── app/               # bootstrap, providers, router
│       │   ├── components/        # shell e componentes shadcn/ui
│       │   ├── features/agents/   # API, hooks, schemas, componentes e telas do domínio
│       │   ├── features/chat/     # API, hooks e componentes da aba Chat
│       │   ├── features/chat-global/ # thread única, roteamento e composer de /chat
│       │   ├── mocks/             # seed + handlers MSW (agentes, chat e roteamento)
│       │   ├── routes/            # /chat, lista, detalhe, criação, edição, configs, 404
│       │   └── test/              # setup Vitest e utilitários de render
│       ├── e2e/                   # smoke Playwright (desktop + mobile)
│       ├── public/                # mockServiceWorker.js
│       └── package.json
├── packages/
│   └── typescript-config/         # @repo/typescript-config
│       ├── base.json
│       ├── nextjs.json
│       ├── react-library.json
│       └── vite.json
├── infra/
│   └── postgres/init/             # criação do banco de testes no compose
├── compose.yaml                   # PostgreSQL 17 local
├── .docs/                         # esta documentação
├── .specs/                        # specs e roadmap
├── .plans/                        # planos de execução
├── adrs/                          # decisões arquiteturais
├── .agents/skills/                # skills dos agentes
├── turbo.json
└── package.json
```

Workspaces declarados em `package.json`: `apps/*` e `packages/*`.

## 4. Implementado (existe no repositório hoje)

### `apps/api` — backend NestJS

- Aplicação NestJS 12 **ESM** (`"type": "module"`), imports relativos com extensão `.js`.
- Plataforma HTTP Express (`@nestjs/platform-express`); sobe em `process.env.PORT ?? 8080` (`src/main.ts`) e habilita shutdown hooks.
- `AppModule` importa `AgentsModule` e `ChatModule`; registra globalmente `DomainExceptionFilter` (`APP_FILTER`) e `StandardSchemaValidationPipe` (`APP_PIPE`). `GET /` continua respondendo `"Hello World!"` como health básico.
- **Persistência:** Prisma 7.10.1 + PostgreSQL 17. `prisma/schema.prisma` define `agents`, `agents_configs`, `conversations` e `messages`, com enums, FKs em cascata, índices e timestamps. A migração `20261113000000_init` inclui o índice único parcial de configuração ativa e os checks de cron via SQL manual; `20261116000000_agent_chat` adiciona o chat.
- **PrismaService:** usa `@prisma/adapter-pg`, falha cedo quando `DATABASE_URL` não existe, conecta de forma lazy, desconecta no shutdown e expõe helper de transação com `PRISMA_TRANSACTION_MAX_WAIT_MS` e `PRISMA_TRANSACTION_TIMEOUT_MS` (padrão `5000`).
- **CLI e geração:** `prisma.config.ts` (Prisma 7) carrega `.env`; o Prisma Client é gerado em `src/generated/prisma` (ignorado pelo Git) e o `build` roda `prisma generate`.
- **CRUD de agentes:** `agents` em camadas `interface`/`application`/`domain`/`infrastructure`. Endpoints: `POST/GET /agents`, `GET/PATCH/DELETE /agents/:id`, `POST/GET /agents/:id/configs` e `POST /agents/:id/configs/:configId/activate`. Configurações são versionadas, com uma única ativa por agente; conflitos e validações são mapeados pelo filtro global.
- **Chat:** `chat` em camadas equivalentes. Endpoints: `GET/POST /agents/:agentId/conversations`, `GET/DELETE /agents/:agentId/conversations/:conversationId`, `POST /agents/:agentId/conversations/:conversationId/messages` com SSE (`start`, `delta`, `done`, `error`) e `POST /chat/route` para escolher o agente do chat global.
- **Roteamento do chat global:** `RouteChatAgentUseCase` lista apenas agentes `ACTIVE` com configuração ativa, prefere o agente atual elegível e usa fallback determinístico (`name` pt-BR, depois `id`). `AgentClassifierPort` isola o classificador; `AiSdkAgentClassifier` usa Vercel AI SDK (`generateText` + `Output.object`) sobre Ollama OpenAI-compatible, com `CHAT_ROUTE_MODEL`/`CHAT_ROUTE_TIMEOUT_MS` e parser JSON textual de fallback.
- **Engine de chat:** `ChatModelPort` abstrai o provider; `LangChainOllamaChatModel` usa `ChatOllama`, resolve o modelo ativo com fallback para `OLLAMA_MODEL`, lista modelos via `/api/tags` com cache de 30s e repassa `temperature`, `maxTokens` e opções conhecidas de `settings`. O AI SDK não substitui esse engine nem o SSE.
- **Regras do stream:** só agentes `ACTIVE` com configuração ativa; mensagem do usuário persistida antes do stream; assistente persistido como `COMPLETE` ou `FAILED` (com conteúdo parcial); uma geração ativa por conversa por instância via registry em memória.
- **Infra local:** `compose.yaml` na raiz sobe PostgreSQL 17 com os bancos `agents` e `agents_test`; `apps/api/.env.example` documenta `PORT`, `DATABASE_URL`, `DATABASE_URL_E2E`, `PRISMA_TRANSACTION_MAX_WAIT_MS`, `PRISMA_TRANSACTION_TIMEOUT_MS`, `OLLAMA_*`, `CHAT_ROUTE_MODEL` e `CHAT_ROUTE_TIMEOUT_MS`.
- **Testes:** Vitest unitário (use-cases e schemas) e e2e com Supertest + PostgreSQL (`DATABASE_URL_E2E`), usando adapter fake de chat. O e2e roda sequencialmente para evitar truncamento concorrente das tabelas.
- **Servidores MCP (clientes externos configurados):** slice `mcp` em `interface`/`application`/`domain`/`infrastructure`, com `McpClientPort` isolando o SDK. Endpoints `GET/POST /mcp-servers`, `GET/PATCH/DELETE /mcp-servers/:id` e `POST /mcp-servers/:id/test`. O teste usa `tools/list`, tem timeout de 10 s e responde `{ serverId, transport, durationMs, tools }`; falhas viram `502` com mensagem genérica.
- **Credenciais MCP:** coluna `credentials_ciphertext bytea` em `mcp_servers` (`nonce(12) || tag(16) || ciphertext`), cifrada com AES-256-GCM a partir de `MCP_ENCRYPTION_KEY`. A API nunca devolve `credentials`, apenas `hasCredentials`; `PATCH` usa `"****"` para preservar e `null` para remover. Nome único case-insensitive (`mcp_servers_name_lower_key`).
- **Migração MCP:** enum `McpTransport` (`SSE`, `STREAMABLE_HTTP`) e tabela `mcp_servers` nas migrações `20261125001148_mcp_servers` e `20261125002000_mcp_servers_case_insensitive_name`. `.env.example` documenta `MCP_ENCRYPTION_KEY`.
- **Servidor MCP exposto (`/mcp`, `mcp-server`):** endpoint HTTP Streamable para ferramentas de agentes. Autenticação: `Authorization: Bearer <api_key>` (API keys por usuário, armazenadas como hash SHA-256, com `expiresAt` padrão de 15 min configurável via `API_KEY_TTL_MINUTES` e revogação via `revokedAt`; limite de 10 utilizáveis por usuário) validado no banco; se Bearer ausente/ inválido no contexto do Bearer, há fallback para `x-api-key` = `MCP_SERVER_API_KEY` quando não enviado Bearer. Se Bearer for enviado e inválido/revocado/expirado, retorna **401** (sem fallback). Gestão em `api-keys` (`GET/POST/DELETE /api-keys`) e UI em `apps/web` (API Keys). O controller usa `@Public()` para que o `AuthGuard` global (cookie JWT) não intercepte o `/mcp`; a autenticação fica a cargo do `McpApiKeyGuard`.
- Scripts: `build`, `start`, `start:dev`, `start:prod`, `lint` (oxlint), `check-types`, `test` (Vitest), `test:e2e`, `test:cov`, `db:generate`, `db:migrate`, `db:deploy`, `db:studio`.
- Observabilidade: `AGENTS.md` do app aponta para o NestJS Observe, mas `ObserveModule` **não está** registrado — nada é enviado hoje.

### `apps/web` — console de agentes (Agents Studio)

- **React 19 + Vite 8 + TypeScript strict**, SPA sem autenticação, UI em pt-BR.
- **Tailwind CSS v4 + shadcn/ui** com tema dark único "bancada de instrumentos" e componentes acessíveis (Radix).
- Rotas com **React Router 8** (lazy por rota): `/chat` (fora do `AppShell`, em tela cheia), `/agents`, `/agents/new`, `/agents/:id`, `/agents/:id/edit`, `/agents/:id/configs/new` e fallback 404. O detalhe expõe as abas **Visão geral**, **Configurações** e **Chat**; abas, filtros, paginação e conversa selecionada refletem a URL (`?tab=chat&conversation=<id>`).
- **Dados**: `fetch` nativo + **TanStack Query 5**, **Zod 4** + **react-hook-form**, formatação com `Intl` (pt-BR), mapeamento de erros do NestJS.
- **Contrato da API de agentes coberto no cliente**: listar/filtrar/paginar, detalhe, criar (com configuração inicial opcional), editar, duplicar, alternar status, excluir, criar/listar/ativar versões de configuração.
- **Chat no cliente**: lista de conversas (sidebar no desktop e `select` no mobile), histórico completo, composer, stop, estados vazios/erro e bloqueio quando o agente está pausado ou sem configuração ativa. O stream usa `fetch` nativo + `AbortController`, com parser SSE próprio; o histórico é cacheado via TanStack Query e o texto é renderizado como **Markdown seguro** (`react-markdown` + `remark-gfm`, sem HTML cru).
- **Chat global (`/chat`)**: tela cheia sem header/footer, item **Chat** como primeiro da navegação, botão único de voltar para `/agents`, thread em memória e composer fixo com **+** (nova conversa), envio e **Parar**. Cada mensagem chama `POST /chat/route`; o cliente reutiliza/cria conversa por agente e faz o stream pelo endpoint SSE existente. Trocar de agente abre nova conversa; recarregar perde a thread global.
- **MSW 3** no browser e no Node com seed em memória, latência simulada, `404`/`409`, validações fiéis às specs e stream SSE simulado para o chat.
- **Modos**: `VITE_API_MODE=mock|real` (default `mock` em dev e `real` em produção) e `VITE_API_URL=/api`; o dev server faz proxy de `/api` para `http://localhost:8080` removendo o prefixo.
- **Testes**: Vitest + Testing Library (schemas, cliente, telas, formulários, chat, stream e chat global) e Playwright smoke desktop/mobile (`e2e/agents-smoke.spec.ts`, `e2e/chat-global.spec.ts`).
- **Console MCP:** rota lazy `/mcp` com link na sidebar, feature `features/mcp` (API, hooks TanStack Query, schema Zod, diálogos de cadastro/edição, teste e exclusão, tabela e badge de transporte). As credenciais são exibidas como "Cadastradas"/"Nenhuma"; o teste mostra nome e descrição das ferramentas descobertas.
- **Console API Keys:** rota lazy `/api-keys` (menu “API Keys”) e feature `features/api-keys` para listar/criar/revogar chaves; o `secret` é exibido uma única vez após a criação.
- **MSW MCP:** `mocks/mcp-store.ts` com seed, CRUD em memória, sentinela `"****"` e ferramentas simuladas; handlers para todos os endpoints `/api/mcp-servers` e reset no endpoint `POST /api/mock/reset`.
- Scripts: `dev`, `build`, `preview`, `lint` (oxlint), `check-types` (`tsc --noEmit`), `test`, `test:watch`, `test:e2e`.

### `packages/typescript-config` — `@repo/typescript-config`

- `base.json`: config base (NodeNext, strict, ES2022).
- `nextjs.json`: preset para Next.js.
- `react-library.json`: preset para biblioteca React.
- `vite.json`: preset para apps Vite/React (Bundler, `react-jsx`, DOM, `noEmit`).

### Raiz

- `turbo.json` com as tasks `build`, `lint`, `check-types` e `dev`; `build.outputs` cobre `dist/**` (Vite/Nest), `generated/**` (Prisma Client) e `.next/**`.
- Scripts raiz: `build`, `dev`, `lint`, `format`, `check-types`.
- `.specs/` com roadmap (`INDEX.md`) e specs; `.plans/` com planos de execução; `adrs/` com decisões arquiteturais.
- `.github/workflows/` com automações de agentes (issue OpenCode, review PR OpenCode, QA PR Claude) e `.github/agents-prompts/` com prompts versionados (ver `.docs/DEVELOPMENT.md`).

## 4.5 Alvo — MCP (planejado, não implementado)

- **Vincular servidores MCP a agentes** e usar as ferramentas descobertas no chat/function calling.
- **Transporte `stdio`** para servidores locais (ex.: servidor MCP exposto).
- **Persistência/cache das ferramentas descobertas** e sincronização periódica.

## 5. Alvo (planejado — **não implementado**)

> Confirme no código antes de usar qualquer item abaixo.

- **Execução/agendamento de agentes** — o chat manual existe, mas não há execução automática, cron real, histórico de execuções nem verificação de saúde do agente.
- **Ferramentas/function calling, RAG, anexos e imagens** — o chat atual é somente texto.
- **Autenticação/autorização** — não decididas (o console web é interno e sem login nesta fase).
- **Lock distribuído de streaming e retomada após reload** — o registry é em memória e cobre uma instância; não há retomada de stream.
- **Paginação/renomeação/regeneração de mensagens** — o histórico é carregado completo e não há edição ou regeneração nesta entrega.
- **Script `commit-and-push`** — referenciado pela skill `implement-me`, mas **não existe** no `package.json` raiz.
- **`@repo/ui` e `@repo/eslint-config`** — foram removidos do scaffold do `create-turbo` e não existem.

## 6. Limites e princípios

- **Backend não conhece detalhes do frontend**: comunicação por HTTP/OpenAPI.
- **Config compartilhada mora em `packages/*`** e é referenciada pelos apps.
- **Reutilize antes de criar**: verifique os pacotes first-party do Nest (`apps/api/AGENTS.md`) e os workspaces existentes antes de adicionar dependências.
- **ESM em todo o backend**: imports relativos terminam em `.js`.

## 7. Notas de implementação (recente)

- **Memórias e guardrails (MVP, spec 008)**: no chat o prompt inclui guardrails (escopo/instruções do agente) e, quando houver, memória hard em `agent_memories` (até 3 resumos mais recentes, ~2000 chars no total injetado). Memória soft = histórico da conversa atual (`MAX_CONTEXT_MESSAGES`). Endpoints internos: `POST/GET /agents/:id/memories`.
- **Chat global com roteamento (spec 012)**: `/chat` escolhe o agente via `POST /chat/route` (AI SDK/Ollama), prefere o agente atual e faz fallback determinístico. A thread é local à página e o contexto não atravessa agentes; a execução continua no stream SSE por agente. Decisão registrada na ADR 0009, que substitui parcialmente a ADR 0008.
