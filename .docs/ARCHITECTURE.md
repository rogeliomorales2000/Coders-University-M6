# ARCHITECTURE.md

Documento de arquitetura do monorepo. Descreve **o que existe hoje (Implementado)** e **o que está planejado (Alvo)**. Regra de ouro: **nunca trate um item "Alvo" como existente** — confirme no código antes de assumir.

## 1. Propósito

Plataforma para **gerenciar agentes customizados/personalizados/privados**: criar, executar, atualizar e verificar agentes. O domínio está detalhado em [`BUSNIESS.md`](./BUSNIESS.md).

## 2. Stack

| Camada          | Tecnologia                                      | Estado       |
| --------------- | ----------------------------------------------- | ------------ |
| Monorepo        | Turborepo `^2.11.11`                            | Implementado |
| Package manager | Bun `1.4.2` (workspaces)                        | Implementado |
| Runtime         | Node.js `>=24`                                  | Implementado |
| Linguagem       | TypeScript (`7.0.2` na raiz, `^6.0.2` no `api`) | Implementado |
| Backend         | NestJS 12 (ESM, `@nestjs/platform-express`)     | Implementado |
| Frontend        | React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui | Implementado |
| Testes          | Vitest (api/web) + Playwright (web)             | Implementado |
| Lint            | oxlint (type-aware) + oxlint-tsgolint           | Implementado |
| Formatação      | Prettier                                        | Implementado |

## 3. Estrutura de workspaces

```
my-turborepo/
├── apps/
│   ├── api/                       # NestJS 12 (ESM) — "api"
│   │   ├── src/                   # main.ts, app.module.ts, app.controller.ts, app.service.ts
│   │   ├── test/                  # testes e2e (Vitest, vitest.config.e2e.ts)
│   │   ├── nest-cli.json
│   │   └── package.json
│   └── web/                       # React + Vite — "web" (Agents Studio)
│       ├── src/
│       │   ├── app/               # bootstrap, providers, router
│       │   ├── components/        # shell e componentes shadcn/ui
│       │   ├── features/agents/   # API, hooks, schemas, componentes e telas do domínio
│       │   ├── mocks/             # seed + handlers MSW (mock do contrato 001)
│       │   ├── routes/            # lista, detalhe, criação, edição, configs, 404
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
- Plataforma HTTP Express (`@nestjs/platform-express`); sobe em `process.env.PORT ?? 8080` (`src/main.ts`).
- Bootstrap atual: apenas `AppModule` com `AppController`/`AppService` respondendo `GET /` → `"Hello World!"`.
- Scripts: `build`, `start`, `start:dev`, `start:prod`, `lint` (oxlint), `test` (Vitest), `test:e2e`, `test:cov`.
- Observabilidade: `AGENTS.md` do app aponta para o NestJS Observe, mas `ObserveModule` **não está** registrado — nada é enviado hoje.

### `apps/web` — console de agentes (Agents Studio)

- **React 19 + Vite 8 + TypeScript strict**, SPA sem autenticação, UI em pt-BR.
- **Tailwind CSS v4 + shadcn/ui** com tema dark único "bancada de instrumentos" e componentes acessíveis (Radix).
- Rotas com **React Router 8** (lazy por rota): `/agents`, `/agents/new`, `/agents/:id`, `/agents/:id/edit`, `/agents/:id/configs/new` e fallback 404. Abas e filtros refletem a URL.
- **Dados**: `fetch` nativo + **TanStack Query 5**, **Zod 4** + **react-hook-form**, formatação com `Intl` (pt-BR), mapeamento de erros do NestJS.
- **Contrato da API de agentes coberto no cliente**: listar/filtrar/paginar, detalhe, criar (com configuração inicial opcional), editar, duplicar, alternar status, excluir, criar/listar/ativar versões de configuração.
- **MSW 3** no browser e no Node com seed em memória, latência simulada, `404`/`409` e validações fiéis à spec `agents-crud.md`.
- **Modos**: `VITE_API_MODE=mock|real` (default `mock` em dev e `real` em produção) e `VITE_API_URL=/api`; o dev server faz proxy de `/api` para `http://localhost:8080` removendo o prefixo.
- **Testes**: Vitest + Testing Library (schemas, cliente, telas e formulários) e Playwright smoke desktop/mobile (`e2e/agents-smoke.spec.ts`).
- Scripts: `dev`, `build`, `preview`, `lint` (oxlint), `check-types` (`tsc --noEmit`), `test`, `test:watch`, `test:e2e`.
- **Limite atual**: o modo real ainda não pode ser validado porque o domínio de agentes não existe em `apps/api`.

### `packages/typescript-config` — `@repo/typescript-config`

- `base.json`: config base (NodeNext, strict, ES2022).
- `nextjs.json`: preset para Next.js.
- `react-library.json`: preset para biblioteca React.
- `vite.json`: preset para apps Vite/React (Bundler, `react-jsx`, DOM, `noEmit`).

### Raiz

- `turbo.json` com as tasks `build`, `lint`, `check-types` e `dev`; `build.outputs` cobre `dist/**` (Vite/Nest) e `.next/**`.
- Scripts raiz: `build`, `dev`, `lint`, `format`, `check-types`.
- `.specs/` com roadmap (`INDEX.md`) e specs; `.plans/` com planos de execução; `adrs/` com decisões arquiteturais.

## 5. Alvo (planejado — **não implementado**)

> Confirme no código antes de usar qualquer item abaixo.

- **Domínio de agentes no backend** — CRUD, configuração versionada, execução e verificação (ver `agents-crud.md` e `BUSNIESS.md`). O `apps/api` continua apenas com o "Hello World".
- **Modo real do frontend** — o cliente e o contrato estão prontos, mas só podem ser validados após a API de agentes existir.
- **Persistência** — banco de dados e ORM ainda **não decididos**. O NestJS tem pacotes first-party (`@nestjs/typeorm`, `@nestjs/drizzle`, `@nestjs/mongoose`, `@nestjs/sequelize`); a escolha é decisão pendente.
- **Autenticação/autorização** — não decididas (o console web é interno e sem login nesta fase).
- **Execução/agendamento de agentes** — sem engine, cron real, histórico de execuções ou integração com Mastra.ai.
- **Script `check-types` no `api`** — a task existe no `turbo.json` e o `web` já declara o script, mas o `api` ainda não.
- **Script `commit-and-push`** — referenciado pela skill `implement-me`, mas **não existe** no `package.json` raiz.
- **`@repo/ui` e `@repo/eslint-config`** — foram removidos do scaffold do `create-turbo` e não existem.

## 6. Limites e princípios

- **Backend não conhece detalhes do frontend**: comunicação por HTTP/OpenAPI.
- **Config compartilhada mora em `packages/*`** e é referenciada pelos apps.
- **Reutilize antes de criar**: verifique os pacotes first-party do Nest (`apps/api/AGENTS.md`) e os workspaces existentes antes de adicionar dependências.
- **ESM em todo o backend**: imports relativos terminam em `.js`.
