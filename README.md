# my-turborepo

Monorepo gerenciado com [Turborepo](https://turborepo.dev/) e [Bun](https://bun.sh/) para uma plataforma de **gestão de agentes customizados/personalizados/privados** — criar, executar, atualizar e verificar agentes.

## Estrutura

```
my-turborepo/
├── apps/
│   ├── api/                    # Backend NestJS 12 (ESM) + Prisma — "api"
│   └── web/                    # Console React + Vite (Agents Studio) — "web"
├── packages/
│   └── typescript-config/      # @repo/typescript-config
├── infra/postgres/init/        # criação do banco de testes no compose
├── compose.yaml                # PostgreSQL 17 local
├── .docs/                      # documentação do projeto
├── .specs/                     # specs e roadmap
├── .plans/                     # planos de execução
├── adrs/                       # decisões arquiteturais
├── .agents/skills/             # skills dos agentes
└── turbo.json
```

| Workspace                    | Descrição                                            | Estado       |
| ---------------------------- | ---------------------------------------------------- | ------------ |
| `apps/api`                   | Backend **NestJS 12** (ESM, Vitest, oxlint).         | Implementado |
| `apps/web`                   | Console **React 19 + Vite 8** (Tailwind, shadcn/ui). | Implementado |
| `packages/typescript-config` | Configs TS compartilhadas.                           | Implementado |

O backend expõe o **CRUD de agentes**, configurações versionadas e o **chat com streaming SSE**, com persistência em **PostgreSQL 17 + Prisma 7.10.1** e engine **LangChain + Ollama**. O schema e as migrações ficam em `apps/api/prisma/`; o `compose.yaml` sobe o banco local.

O frontend funciona em modo **mock** (MSW) por padrão e também em **modo real** (`VITE_API_MODE=real`) contra a API. A aba **Chat** do detalhe do agente usa Ollama quando o backend está em modo real.

O scaffold padrão do `create-turbo` (`apps/web`, `apps/docs`, `packages/ui`, `packages/eslint-config`) foi removido. A config compartilhada de TypeScript foi mantida.

## Documentação

Comece por [`AGENTS.md`](./AGENTS.md) (contrato operacional e índice). A documentação detalhada está em `.docs/`:

- [`ARCHITECTURE.md`](./.docs/ARCHITECTURE.md) — estrutura, stack e **Implementado vs Alvo**.
- [`DEVELOPMENT.md`](./.docs/DEVELOPMENT.md) — comandos, portas e convenções.
- [`RULES.md`](./.docs/RULES.md) — processo (ciclo de spec, planos, ADRs, commits).
- [`QA.md`](./.docs/QA.md) — portões de qualidade.
- [`BUSNIESS.md`](./.docs/BUSNIESS.md) — domínio de negócio.

## Comandos

Executados na raiz do monorepo:

```sh
bun install          # instala as dependências
bun run dev          # roda "dev" em todos os workspaces (api + web)
bun infra:up         # sobe o PostgreSQL local via Docker Compose
bun infra:down       # derruba o PostgreSQL local
bun run build        # roda "build" em todos os workspaces
bun run lint         # roda "lint" em todos os workspaces
bun run check-types  # roda "check-types" em todos os workspaces
bun run format       # formata o código com Prettier
```

Para rodar uma tarefa em um workspace específico:

```sh
bunx turbo run dev --filter=api
bun run --filter=api db:migrate   # aplica migrações no PostgreSQL local
bun run --filter=api db:studio    # Prisma Studio
bun run --filter=api test         # Vitest unitário
bun run --filter=api test:e2e     # Vitest e2e (precisa de DATABASE_URL_E2E)
bun run --filter=web dev          # http://localhost:5173 (mock por padrão)
bun run --filter=web test         # Vitest
bun run --filter=web test:e2e     # Playwright (desktop + mobile)
```

## Banco de dados local

```sh
cp apps/api/.env.example apps/api/.env   # PowerShell: Copy-Item apps/api/.env.example apps/api/.env
bun infra:up                              # PostgreSQL 17 em localhost:5432 (requer Docker rodando)
bun run --filter=api db:migrate           # prisma migrate dev
ollama pull qwen3:4b-instruct-2507-q4_K_M # modelo padrão do chat
```

Para conversar em modo real, suba a API (`bun run --filter=api start:dev`), o Ollama (`ollama serve`) e o web com `VITE_API_MODE=real`. Detalhes, variáveis de ambiente e alternativas sem Docker em [`DEVELOPMENT.md`](./.docs/DEVELOPMENT.md).

## Criando um novo app

Adicione o projeto em `apps/` (por exemplo, `apps/web`) com seu próprio `package.json`. Como os workspaces usam `apps/*` e `packages/*`, o Turborepo o detecta automaticamente.

No `package.json` do app, referencie a config compartilhada:

```json
{
  "devDependencies": {
    "@repo/typescript-config": "*"
  }
}
```

Detalhes em [`DEVELOPMENT.md`](./.docs/DEVELOPMENT.md).

## Links úteis

- [Tasks](https://turborepo.dev/docs/crafting-your-repository/running-tasks)
- [Caching](https://turborepo.dev/docs/crafting-your-repository/caching)
- [Filtering](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters)
- [Configuration Options](https://turborepo.dev/docs/reference/configuration)
