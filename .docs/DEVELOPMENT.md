# DEVELOPMENT.md

Como rodar, testar e seguir as convenções do monorepo.

## 1. Pré-requisitos

- **Node.js** `>=24`.
- **Bun** `1.4.2` (gerenciador de pacotes e runner).

## 2. Comandos

Todos executados na raiz do monorepo (Turborepo orquestra os workspaces):

```sh
bun install          # instala as dependências de todos os workspaces
bun run dev          # roda a task "dev" em todos os workspaces (api + web)
bun infra:up         # sobe o PostgreSQL local via Docker Compose
bun infra:down       # derruba o PostgreSQL local
bun run build        # roda a task "build" em todos os workspaces
bun run lint         # roda a task "lint" em todos os workspaces
bun run check-types  # roda a task "check-types" em todos os workspaces
bun run format       # formata com Prettier (root)
```

Rodar uma task em um workspace específico:

```sh
bunx turbo run dev --filter=api
bunx turbo run dev --filter=web
```

> O `api` usa `nest start --watch`. No primeiro start, a compilação pode levar cerca de 1 minuto antes de abrir a porta `8080`; aguarde a mensagem `Nest application successfully started`.

### `apps/api`

```sh
bun run --filter=api dev           # watch mode (task "dev" usada pelo Turbo)
bun run --filter=api start:dev     # alias direto do watch mode
bun run --filter=api start:prod    # produção (node dist/main)
bun run --filter=api test          # testes unitários (Vitest)
bun run --filter=api test:e2e      # testes e2e (requer DATABASE_URL_E2E + migrações aplicadas)
bun run --filter=api test:cov      # cobertura
bun run --filter=api lint          # oxlint --type-aware
bun run --filter=api check-types   # tsc --noEmit
bun run --filter=api db:generate   # prisma generate
bun run --filter=api db:migrate    # prisma migrate dev (banco local)
bun run --filter=api db:deploy     # prisma migrate deploy (CI/produção)
bun run --filter=api db:studio     # Prisma Studio
```

### `apps/web`

```sh
bun run --filter=web dev           # Vite em http://localhost:5173
bun run --filter=web build         # tsc --noEmit + vite build
bun run --filter=web preview       # serve o build de produção
bun run --filter=web lint          # oxlint --type-aware src/
bun run --filter=web check-types   # tsc --noEmit
bun run --filter=web test          # Vitest (jsdom + MSW node)
bun run --filter=web test:watch    # Vitest em watch
bun run --filter=web test:e2e      # Playwright (desktop + Pixel 7)
```

O `test:e2e` sobe o dev server em modo mock automaticamente. Se os browsers do Playwright ainda não estiverem instalados, rode `bunx playwright install chromium` (na pasta `apps/web` ou na raiz).

### Banco de dados local (PostgreSQL + Prisma)

```sh
# 1. Crie o .env do api a partir do exemplo
cp apps/api/.env.example apps/api/.env
# PowerShell: Copy-Item apps/api/.env.example apps/api/.env

# 2. Suba o PostgreSQL local (bancos `agents` e `agents_test`)
bun infra:up

# 3. Aplique a migração inicial
bun run --filter=api db:migrate
```

- `db:migrate` usa `prisma migrate dev` e exige o banco local. `db:deploy` aplica migrações em CI/produção.
- `db:generate` regenera o Prisma Client em `apps/api/src/generated/prisma` (ignorado pelo Git). O `build` do `api` já roda `prisma generate`.
- `db:studio` abre o Prisma Studio.
- Sem Docker, `bunx prisma dev --detach` (em `apps/api`) sobe um PostgreSQL local; use a URL impressa em `DATABASE_URL` para migrar/validar.
- Para validar o schema sem conectar no banco: `bunx prisma validate` (em `apps/api`).
- `DATABASE_URL_E2E` é usada pelos testes e2e. Eles truncam as tabelas de agentes antes de cada teste, então **não aponte para um banco com dados reais**. O e2e roda com `fileParallelism: false` e timeout de transação maior para evitar interferência entre specs.

### Chat local (Ollama)

```sh
ollama serve                                  # http://localhost:11434
ollama pull llama3.2     # modelo padrão do fallback
```

- `OLLAMA_BASE_URL` aponta para o serviço; `OLLAMA_MODEL` é o modelo de fallback quando `config.model` não está disponível.
- `OLLAMA_REQUEST_TIMEOUT_MS` controla o timeout do stream (padrão `120000`). Em máquinas com CPU lenta, o primeiro carregamento do modelo pode exigir um valor maior.
- O chat global usa o mesmo Ollama via endpoint OpenAI-compatible para classificar o prompt: `CHAT_ROUTE_MODEL` (fallback `OLLAMA_MODEL`) e `CHAT_ROUTE_TIMEOUT_MS` (padrão `10000`). O streaming da resposta continua no pipeline LangChain + SSE.
- Os testes e2e **não** dependem do Ollama real: o módulo de teste injeta um adapter fake. A validação com Ollama é manual, via aba Chat/chat global com `VITE_API_MODE=real` ou via `POST /agents/:agentId/conversations/:conversationId/messages`.

## 3. Portas

| Serviço        | Porta            | Observação                                                                       |
| -------------- | ---------------- | -------------------------------------------------------------------------------- |
| `apps/api`     | `8080` (default) | `process.env.PORT ?? 8080` (`apps/api/src/main.ts`).                             |
| `apps/web`     | `5173`           | Vite com `strictPort`; proxy de `/api` para `http://localhost:8080`.             |
| PostgreSQL     | `5432`           | `compose.yaml` (serviço `postgres`) — bancos `agents` e `agents_test`.           |
| Ollama         | `11434`          | `OLLAMA_BASE_URL`; usado pelo chat via LangChain.                                |
| MSW no browser | —                | `VITE_API_MODE=mock` (default em dev) intercepta as chamadas no próprio browser. |
| WS telemetria  | `8080`           | `ws(s)://.../ws/telemetry` (mesma origem/porta do `api` em dev).                 |

## 4. Convenções de código

### Backend (`apps/api`) — ESM

- O app é **ESM** (`"type": "module"`): **imports relativos terminam em `.js`** (ex.: `import { AppModule } from './app.module.js'`).
- `__dirname` não existe — use `import.meta.dirname`.
- **Testes rodam em Vitest**, então mocks são `vi.fn()` (não `jest.fn()`).
- Lint com **oxlint** (`oxlint --type-aware src/ test/ prisma.config.ts`); formatação com Prettier.
- Antes de adicionar biblioteca, confira os pacotes first-party do Nest listados em `apps/api/AGENTS.md`.
- Validação aceita Standard Schema (Zod/Valibot/ArkType) via `StandardSchemaValidationPipe`; `class-validator` continua disponível via `ValidationPipe`.
- **Prisma 7:** schema em `apps/api/prisma/schema.prisma`, migrações em `apps/api/prisma/migrations/` e client gerado em `apps/api/src/generated/prisma` (ignorado). O CLI lê `apps/api/prisma.config.ts`; `prisma generate` funciona sem banco, mas migrações exigem `DATABASE_URL`.
- **SQL manual na migração:** o índice único parcial de configuração ativa e os checks de cron não são declarativos no Prisma 7. Preserve-os ao criar migrações futuras.
- **Transações Prisma:** use `PrismaService.transaction()` (ou `transactionOptions()` em batch) para que `PRISMA_TRANSACTION_MAX_WAIT_MS` e `PRISMA_TRANSACTION_TIMEOUT_MS` sejam respeitados. O padrão é `5000`; o e2e usa `30000`.
- **Camadas:** `domain`/`application` não importam Nest, Prisma, Zod ou LangChain; `interface/http` valida com Zod e chama use-cases; `infrastructure` implementa as portas.
- **Chat/SSE:** o controller usa `@Sse(..., { method: RequestMethod.POST })` e `@SseSignal()`; o stream é produzido pelo use-case e exposto como `Observable<MessageEvent>`. Persistência e abort/erro ficam no use-case, não no controller.

### Frontend (`apps/web`)

- **React 19 + Vite 8**, TypeScript strict, alias `@/` → `src/`.
- Estrutura por **feature**: `src/features/agents` concentra API, hooks, schemas, componentes e telas; `src/features/chat` concentra conversas e stream por agente; `src/features/chat-global` concentra a thread única e o composer de `/chat`; `src/routes` apenas compõe páginas.
- UI: **Tailwind CSS v4 + shadcn/ui**; tokens semânticos em `src/styles/globals.css`. Não use cores literais soltas — prefira os tokens (`background`, `foreground`, `primary`, `muted`, `border`, etc.).
- Dados: **TanStack Query** para cache/invalidação; `fetch` centralizado em `src/lib/api-client.ts`; erros do NestJS normalizados em `features/agents/lib/error-mapping.ts`.
- Formulários: **react-hook-form + Zod**; mensagens em pt-BR e erros da API mapeados para o campo correspondente.
- Chat: `fetch` nativo com parser SSE e `AbortController`; o estado local do stream coexiste com o histórico persistido no TanStack Query. Markdown é renderizado com `react-markdown` + `remark-gfm` e `skipHtml`.
- **Chat global:** `/chat` fica fora do `AppShell`, chama `POST /chat/route` a cada mensagem e mantém a thread e o mapa `agentId → conversationId` apenas em memória. O AI SDK não é usado no cliente; a execução continua no SSE por agente. A troca de agente abre uma nova conversa e o botão **+** apenas limpa a thread local.
- Testes: `*.test.ts(x)` ao lado do código (Vitest + Testing Library); e2e em `apps/web/e2e` (Playwright, modo mock).
- O mock (MSW) vive em `src/mocks` e deve permanecer fiel aos contratos das specs `agents-crud.md` e `003-agent-chat.md`.

### Geral

- **TypeScript strict** em todos os workspaces.
- **Prettier** para formatação (raiz formata `**/*.{ts,tsx,md}`).
- **Kebab-case** para nomes de arquivos de spec (`./.specs/<nome>.md`) e mensagens de commit no padrão **Conventional Commits** (ver `RULES.md`).
- Trabalhe e documente em **português (pt-BR)**.

## 5. Variáveis de ambiente

- Arquivos `.env*` são ignorados pelo Git (`.gitignore`).
- A task `build` do Turborepo inclui `.env*` como input.
- O `api` usa `PORT` (opcional), `DATABASE_URL` (PostgreSQL; obrigatória para o Prisma CLI e para o boot da API), `DATABASE_URL_E2E` (testes e2e), `PRISMA_TRANSACTION_MAX_WAIT_MS` e `PRISMA_TRANSACTION_TIMEOUT_MS` (opcionais, padrão `5000`), `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `OLLAMA_REQUEST_TIMEOUT_MS`, `CHAT_ROUTE_MODEL` (opcional; padrão `OLLAMA_MODEL`) e `CHAT_ROUTE_TIMEOUT_MS` (opcional; padrão `10000`), `CORS_ORIGINS` (opcional; lista separada por vírgula), `AGENT_TELEMETRY_RETENTION_DAYS` (opcional; padrão `7`, dias de retenção de eventos em `agent_telemetry_events`) e `AUTH_COOKIE_NAME`/`JWT_SECRET` conforme autenticação. Veja `apps/api/.env.example`.
- Observabilidade (NestJS Observe) usaria `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET`, mas **não está configurada**.
- **WebSocket (telemetria 3D):** endpoint `ws(s)://<host>/ws/telemetry` (gateway NestJS com adapter `ws`). Autenticação via cookie `auth_token` (JWT); em token ausente/inválido o servidor fecha com código **4401**. O `apps/web` em modo `real` conecta usando o mesmo host/origem do `VITE_API_URL` (ou `window.location` se relativo). CORS é controlado por `CORS_ORIGINS` e `credentials: true` no HTTP; o handshake WS usa cookies do navegador.
- O `web` usa `VITE_API_MODE` (`mock` em dev, `real` em produção) e `VITE_API_URL` (default `/api`). Veja `apps/web/.env.example`.
  - `mock`: MSW intercepta no browser, sem backend (inclui simulador de telemetria para a Visualização 3D).
  - `real`: chamadas HTTP reais via proxy de dev (`/api` → `http://localhost:8080`). Requer `apps/api` e PostgreSQL rodando; o chat também requer Ollama.

## 6. Adicionar um novo app

1. Crie a pasta em `apps/<nome>/` com seu próprio `package.json` (workspaces cobrem `apps/*` automaticamente).
2. Referencie a config compartilhada:

   ```json
   { "devDependencies": { "@repo/typescript-config": "*" } }
   ```

3. Declare os scripts que as tasks do `turbo.json` esperam (`build`, `dev`, `lint`, e `check-types` quando aplicável).
4. Atualize [`ARCHITECTURE.md`](./ARCHITECTURE.md) movendo o item de "Alvo" para "Implementado".

## 7. Automações GitHub (agentes) (MVP)

Workflows em `.github/workflows/` (criadas por esta automação): `agent-issue-opencode.yml`, `agent-pr-review-opencode.yml`, `agent-pr-qa-claude.yml`.

- **Eventos (MVP):** `issues.opened`; `pull_request.opened` (sem `synchronize`). Não usar `pull_request_target` salvo necessidade documentada.
- **Permissões mínimas sugeridas:** issues workflow `{ issues: write, contents: read }`; PR workflows `{ pull-requests: write, contents: read }`.
- **Secrets sugeridos (a confirmar no setup, sem valores no repo):**
  - `OPENCODE_API_KEY` (ou variável exigida pelo CLI OpenCode escolhido) — usado nos workflows de issue e review de PR.
  - `ANTHROPIC_API_KEY` — usado no workflow de QA (Claude Code/CLI).
  - `ANTHROPIC_ORG_ID` — opcional/conforme integração escolhida (ex.: `f31a78e6-8f62-4a67-bf9b-c0758df5ed9a` se exigido pelo fluxo).
- **Política de forks:** jobs que exigem segredos de LLM **não** devem rodar com segredos em PRs de forks; os workflows de PR atuais pulam quando `github.event.pull_request.head.repo.fork == true`.
- **Idempotência:** comentários automáticos usam marcadores HTML ocultos (`<!-- gh-agent-automation:issue-opencode -->`, `<!-- gh-agent-automation:pr-review-opencode -->`, `<!-- gh-agent-automation:pr-qa-claude -->`); o workflow edita o comentário existente quando encontra o marcador.
- **Prompts versionados:** `.github/agents-prompts/` (`issue-opencode.md`, `pr-review-opencode.md`, `pr-qa-claude.md`).
- **Testar localmente (parcial):** validar YAML mentalmente, rodar `actionlint` se instalado, e simular publicação de comentários com `gh` em um repo de teste. A chamada real aos CLIs (OpenCode/Claude) via `bunx`/`npx` pode exigir instalação/configuração adicional no runner — ajuste os workflows conforme o pacote/comando escolhido.
- **QA no PR (Claude workflow):** executa `bun install --frozen-lockfile`, `bun run lint`, `bun run check-types` e registra resultados no comentário; testes E2E pesados não rodam por padrão.

### Criar issues via GitHub (uso por agentes/operadores)

Com um token que tenha permissão `issues: write` (ex.: `GH_TOKEN` em ambiente autorizado), exemplo:

```sh
gh issue create --repo owner/repo --title "Título" --body "Descrição"
```

Não versione segredos; use variáveis de ambiente ou segredos do CI.

## 8. Servidor MCP exposto (API platform)

O `apps/api` expõe um servidor MCP (Model Context Protocol) via **HTTP** (Streamable HTTP) com tools para operar agentes.

- **Endpoint:** `POST /mcp` (e métodos suportados pelo transporte Streamable HTTP). URL local: `http://localhost:8080/mcp` (ou a porta definida em `PORT`).
- **Autenticação (obrigatória):** duas formas (precedência):
  1. **Bearer API key (conta):** header `Authorization: Bearer <api_key>`. A chave é criada em `POST /api-keys` (autenticado por JWT/cookie) e validada no banco (hash SHA-256, não revogada, não expirada). Se `Authorization: Bearer ...` for enviado e a chave for inválida/revogada/expirada, a API retorna **401** (sem fallback para o método env).
  2. **Chave de ambiente (legado):** header `x-api-key` com `MCP_SERVER_API_KEY`. Usado **apenas** quando não há Bearer válido no fluxo acima. Sem credencial válida aplicável, retorna 401.
- **Variáveis de ambiente:** `MCP_SERVER_API_KEY` e `API_KEY_TTL_MINUTES` (em `apps/api/.env`). Exemplo em `apps/api/.env.example`.
- **API Keys (conta):** `GET /api-keys`, `POST /api-keys` (retorna `secret` uma única vez), `DELETE /api-keys/:id` (revoga). TTL padrão de **15 minutos**, configurável via `API_KEY_TTL_MINUTES` (minutos; ex.: `43200` = 30 dias para uso local com OpenCode). Limite de **10** chaves utilizáveis por usuário (`revokedAt IS NULL` e `expiresAt > now`). UI em `apps/web` (menu “API Keys”).
- **Tools expostas (MVP):**
  - `agents_list` — lista agentes (`q`, `status`, `triggerType`, `page`, `pageSize`), retorno alinhado a `GET /agents` (`data` + `meta`).
  - `agents_create` — cria agente (campos equivalentes a `POST /agents`, com `config` opcional inicial).
  - `agents_update` — atualiza agente (`id` + campos permitidos: `name`, `description`, `instructions`, `status`), equivalente a `PATCH /agents/:id`.
- **Exemplo (cliente MCP):** `Authorization: Bearer <api_key>` apontando para `http://localhost:8080/mcp` (ou `x-api-key` apenas em cenários legados sem Bearer).
- **Observação:** transporte Streamable HTTP (stateless).

### OpenCode como cliente MCP

O repositório já inclui um `opencode.json` na raiz configurando o servidor `agents-api`:

```jsonc
{
  "mcp": {
    "servers": {
      "agents-api": {
        "type": "remote",
        "url": "http://localhost:8080/mcp",
        "oauth": false,
        "headers": { "Authorization": "Bearer {env:MCP_API_KEY}" },
        "protocol": "legacy",
      },
    },
  },
}
```

Passos:

1. Crie uma API key (`POST /api-keys` autenticado, ou menu **API Keys** no web; o segredo aparece uma única vez).
2. Exporte `MCP_API_KEY` com o segredo **antes** de iniciar/reiniciar o OpenCode (a substituição `{env:MCP_API_KEY}` é resolvida pelo processo do OpenCode; um serviço já em execução não enxerga a variável nova):
   - PowerShell: `$env:MCP_API_KEY = "ak_..."` e reinicie o serviço (`opencode service restart`), ou defina a variável no perfil do usuário.
3. Verifique a conexão: `opencode mcp list` deve mostrar `agents-api connected`.
4. As tools ficam disponíveis como `agents-api_agents_list`, `agents-api_agents_create` e `agents-api_agents_update` (ou `tools["agents-api"].*` no Code Mode).

> Com `API_KEY_TTL_MINUTES=15` (padrão), a key expira em 15 minutos e o cliente passa a receber 401. Para uso contínuo, configure um TTL maior no `.env` do `api` e reinicie a API.

> Se o serviço do OpenCode já estiver em execução sem `MCP_API_KEY` (e reiniciá-lo não for desejável), use um override local **ignorado pelo Git** em `.opencode/opencode.json` com o header literal (`"Authorization": "Bearer ak_..."`). Ele tem precedência sobre o `opencode.json` da raiz e é recarregado sem reiniciar o serviço. Não versione esse arquivo.

## 7. Turborepo

- Configuração em `turbo.json` (raiz). Tasks: `build`, `lint`, `check-types`, `dev`.
- **Antes de mudar configuração/comandos do Turborepo**, consulte os docs embutidos do pacote `turbo` instalado (ver o bloco gerenciado em `AGENTS.md`) — a versão instalada pode diferir do que você conhece.
