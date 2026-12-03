<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# AGENTS.md — Contrato operacional

> **Leia este arquivo antes de qualquer tarefa.** Ele é o contrato operacional e o índice da documentação do projeto.
> O bloco gerenciado pelo Turborepo acima é reescrito automaticamente — não o remova.

## O que é este repositório

Monorepo ([Turborepo](https://turborepo.dev/) + [Bun](https://bun.sh/)) de uma plataforma para **gerenciar agentes customizados/personalizados/privados**: criar, executar, atualizar e verificar agentes.

## Estrutura

| Caminho                      | Descrição                                              | Estado       |
| ---------------------------- | ------------------------------------------------------ | ------------ |
| `apps/api`                   | Backend **NestJS 12** (ESM, Vitest, oxlint).           | Implementado |
| `apps/web`                   | Frontend **React + Vite**.                             | **Alvo**     |
| `packages/typescript-config` | Configs TS compartilhadas (`@repo/typescript-config`). | Implementado |

Estrutura, stack e a lista completa de **Implementado vs Alvo**: [`./.docs/ARCHITECTURE.md`](./.docs/ARCHITECTURE.md).

## Índice da documentação (`.docs/`)

| Documento                                    | Conteúdo                                             |
| -------------------------------------------- | ---------------------------------------------------- |
| [`ARCHITECTURE.md`](./.docs/ARCHITECTURE.md) | Estrutura do monorepo, stack e Implementado vs Alvo. |
| [`DEVELOPMENT.md`](./.docs/DEVELOPMENT.md)   | Comandos, portas e convenções de código.             |
| [`RULES.md`](./.docs/RULES.md)               | Processo: ciclo de spec, planos, ADRs e commits.     |
| [`QA.md`](./.docs/QA.md)                     | Portões de qualidade e comandos.                     |
| [`BUSNIESS.md`](./.docs/BUSNIESS.md)         | Domínio: agentes customizados (regras de negócio).   |

## Skills do projeto

Ficam em `.agents/skills/`. Carregue conforme o pedido:

- **Specs**: `create-spec` (criar), `breakdown-specs` (decompor um prompt composto), `refine-spec` (refinar). Saída em `./.specs/`.
- **Execução**: `implement-me` (uma spec de ponta a ponta), `orchestrate-me` (range de specs em paralelo).
- **Requisitos**: `feature-concept` — entrevista **obrigatória** antes de planejar/implementar (ver `RULES.md`).
- **UI/React**: `frontend-design` + `web-design-guidelines` (UI), `vercel-react-best-practices` (React).
- **Testes**: `vitest`, `tdd`, `playwright`.
- Outras de domínio: `supabase`, `supabase-postgres-best-practices`, `shadcn`, `pagamentos`, `web-chat`, `refactor-hexagonal-slices`, `code-review`.

## Regras rápidas

- Antes de planejar/implementar, rode a entrevista da skill `feature-concept` (obrigatória — ver `.docs/RULES.md`).
- **Nunca assuma itens "Alvo" do `ARCHITECTURE.md` como existentes.** Confirme no código.
- Rode os portões de `.docs/QA.md` antes de entregar qualquer iteração.
- Trabalhe e documente em **português (pt-BR)**.
- Prefira o `turbo`/`bun` instalados neste repo; consulte os docs embutidos do pacote `turbo` antes de mudar configuração (ver bloco acima).
