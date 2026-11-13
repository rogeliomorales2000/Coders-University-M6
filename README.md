# my-turborepo

Monorepo gerenciado com [Turborepo](https://turborepo.dev/) e [Bun](https://bun.sh/) para uma plataforma de **gestão de agentes customizados/personalizados/privados** — criar, executar, atualizar e verificar agentes.

## Estrutura

```
my-turborepo/
├── apps/
│   ├── api/                    # Backend NestJS 12 (ESM) — "api"
│   └── web/                    # Console React + Vite (Agents Studio) — "web"
├── packages/
│   └── typescript-config/      # @repo/typescript-config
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

O frontend funciona em modo **mock** (MSW) enquanto o domínio de agentes não existe em `apps/api`. Use `VITE_API_MODE=real` para apontar ao backend real quando disponível.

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
bun run dev          # roda "dev" em todos os workspaces
bun run build        # roda "build" em todos os workspaces
bun run lint         # roda "lint" em todos os workspaces
bun run check-types  # roda "check-types" em todos os workspaces
bun run format       # formata o código com Prettier
```

Para rodar uma tarefa em um workspace específico:

```sh
bunx turbo run dev --filter=api
bun run --filter=web dev          # http://localhost:5173 (mock por padrão)
bun run --filter=web test         # Vitest
bun run --filter=web test:e2e     # Playwright (desktop + mobile)
```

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
