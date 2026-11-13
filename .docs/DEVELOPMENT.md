# DEVELOPMENT.md

Como rodar, testar e seguir as convenções do monorepo.

## 1. Pré-requisitos

- **Node.js** `>=24`.
- **Bun** `1.4.2` (gerenciador de pacotes e runner).

## 2. Comandos

Todos executados na raiz do monorepo (Turborepo orquestra os workspaces):

```sh
bun install          # instala as dependências de todos os workspaces
bun run dev          # roda a task "dev" em todos os workspaces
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

### `apps/api`

```sh
bun run --filter=api start:dev     # watch mode
bun run --filter=api start:prod    # produção (node dist/main)
bun run --filter=api test          # testes unitários (Vitest)
bun run --filter=api test:e2e      # testes e2e
bun run --filter=api test:cov      # cobertura
bun run --filter=api lint          # oxlint --type-aware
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

## 3. Portas

| Serviço        | Porta            | Observação                                                                       |
| -------------- | ---------------- | -------------------------------------------------------------------------------- |
| `apps/api`     | `8080` (default) | `process.env.PORT ?? 8080` (`apps/api/src/main.ts`).                             |
| `apps/web`     | `5173`           | Vite com `strictPort`; proxy de `/api` para `http://localhost:8080`.             |
| MSW no browser | —                | `VITE_API_MODE=mock` (default em dev) intercepta as chamadas no próprio browser. |

## 4. Convenções de código

### Backend (`apps/api`) — ESM

- O app é **ESM** (`"type": "module"`): **imports relativos terminam em `.js`** (ex.: `import { AppModule } from './app.module.js'`).
- `__dirname` não existe — use `import.meta.dirname`.
- **Testes rodam em Vitest**, então mocks são `vi.fn()` (não `jest.fn()`).
- Lint com **oxlint** (`oxlint --type-aware src/ test/`); formatação com Prettier.
- Antes de adicionar biblioteca, confira os pacotes first-party do Nest listados em `apps/api/AGENTS.md`.
- Validação aceita Standard Schema (Zod/Valibot/ArkType) via `StandardSchemaValidationPipe`; `class-validator` continua disponível via `ValidationPipe`.

### Frontend (`apps/web`)

- **React 19 + Vite 8**, TypeScript strict, alias `@/` → `src/`.
- Estrutura por **feature**: `src/features/agents` concentra API, hooks, schemas, componentes e telas; `src/routes` apenas compõe páginas.
- UI: **Tailwind CSS v4 + shadcn/ui**; tokens semânticos em `src/styles/globals.css`. Não use cores literais soltas — prefira os tokens (`background`, `foreground`, `primary`, `muted`, `border`, etc.).
- Dados: **TanStack Query** para cache/invalidação; `fetch` centralizado em `src/lib/api-client.ts`; erros do NestJS normalizados em `features/agents/lib/error-mapping.ts`.
- Formulários: **react-hook-form + Zod**; mensagens em pt-BR e erros da API mapeados para o campo correspondente.
- Testes: `*.test.ts(x)` ao lado do código (Vitest + Testing Library); e2e em `apps/web/e2e` (Playwright, modo mock).
- O mock (MSW) vive em `src/mocks` e deve permanecer fiel ao contrato da spec `agents-crud.md`.

### Geral

- **TypeScript strict** em todos os workspaces.
- **Prettier** para formatação (raiz formata `**/*.{ts,tsx,md}`).
- **Kebab-case** para nomes de arquivos de spec (`./.specs/<nome>.md`) e mensagens de commit no padrão **Conventional Commits** (ver `RULES.md`).
- Trabalhe e documente em **português (pt-BR)**.

## 5. Variáveis de ambiente

- Arquivos `.env*` são ignorados pelo Git (`.gitignore`).
- A task `build` do Turborepo inclui `.env*` como input.
- O `api` usa `PORT` (opcional). Observabilidade (NestJS Observe) usaria `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET`, mas **não está configurada**.
- O `web` usa `VITE_API_MODE` (`mock` em dev, `real` em produção) e `VITE_API_URL` (default `/api`). Veja `apps/web/.env.example`.
  - `mock`: MSW intercepta no browser, sem backend.
  - `real`: chamadas HTTP reais via proxy de dev (`/api` → `http://localhost:8080`). Hoje o backend ainda não implementa o contrato de agentes.

## 6. Adicionar um novo app

1. Crie a pasta em `apps/<nome>/` com seu próprio `package.json` (workspaces cobrem `apps/*` automaticamente).
2. Referencie a config compartilhada:

   ```json
   { "devDependencies": { "@repo/typescript-config": "*" } }
   ```

3. Declare os scripts que as tasks do `turbo.json` esperam (`build`, `dev`, `lint`, e `check-types` quando aplicável).
4. Atualize [`ARCHITECTURE.md`](./ARCHITECTURE.md) movendo o item de "Alvo" para "Implementado".

## 7. Turborepo

- Configuração em `turbo.json` (raiz). Tasks: `build`, `lint`, `check-types`, `dev`.
- **Antes de mudar configuração/comandos do Turborepo**, consulte os docs embutidos do pacote `turbo` instalado (ver o bloco gerenciado em `AGENTS.md`) — a versão instalada pode diferir do que você conhece.
