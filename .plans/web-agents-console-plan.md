# Plano — Console web de agentes (Agents Studio)

Spec: [`.specs/web-agents-console.md`](../.specs/web-agents-console.md)

**Status:** concluído em 2026-11-12. Portões web e raiz executados; smoke Playwright desktop/mobile e checagem de layout em 360 px passando. O modo real permanece pendente da API da spec 001.

## Problema

`apps/web` não existe e a API de agentes (spec 001) ainda é rascunho. O operador não tem interface para gerir agentes, configurações versionadas e histórico. Precisamos entregar a UI agora, integrada ao contrato REST, com backend simulado até a API existir.

## Abordagem

1. Criar `apps/web` como workspace Vite + React + TypeScript strict, reutilizando `@repo/typescript-config` (novo preset `vite.json`).
2. Tailwind v4 + shadcn/ui com tema dark único "bancada de instrumentos" (tinta, osso, latão, serifa + sans + mono para dados).
3. Camada de dados tipada: `fetch` + TanStack Query + Zod + react-hook-form; MSW com seed e contrato fiel à spec 001.
4. Telas: lista com filtros/URL, detalhe com abas, criação, edição, nova versão de configuração, duplicação, status e exclusão.
5. Testes: Vitest + Testing Library para schemas, API, estados e formulários; Playwright smoke em modo mock.
6. QA, docs, ADR e commit.

## Decisões (Q&As da feature-concept)

- Contrato + MSW; `VITE_API_MODE=mock` em dev, `real` em produção; `VITE_API_URL` default `/api` com proxy de dev.
- CRUD + configuração versionada (sem execução/agendamento).
- Conjunto completo de gestão (lista, detalhe com abas, criar/editar, histórico, duplicar, status, excluir).
- Marca "Agents Studio".
- Direção visual operacional densa "bancada de instrumentos".
- Testes unitários/componente + smoke Playwright.
- Criação em um único `POST /agents` com `config` opcional.
- Edição de dados separada da configuração; configuração sempre versionada.
- Duplicação = `GET /agents/:id` + `POST /agents` com novo nome.
- Paginação 20/50; sem virtualização e sem ordenação por coluna.
- Sem auth, sem tema claro, sem command palette, sem diff, sem i18n multi-idioma.

## Passos de implementação

1. **Infra do workspace**
   - `packages/typescript-config/vite.json`.
   - `apps/web/package.json`, `tsconfig*`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `index.html`, `.env.example`, `.gitignore`.
   - Instalar dependências e rodar `shadcn init` + componentes.
   - Ajustar `turbo.json` (`outputs` com `dist/**`) e `bun.lock`.
2. **Fundação visual**
   - `globals.css` com tokens, fontes, `color-scheme`, seleção, scrollbar, reduced motion.
   - App shell, sidebar, mobile nav, page header, brass rule, mode badge.
3. **Contrato e dados**
   - Tipos, env, `api-client`, erro normalizado, formatadores `Intl`.
   - Schemas Zod de agente e configuração (cron, timezone, settings 16 KB).
   - Cliente de API e hooks TanStack Query com invalidações.
   - MSW: seed, handlers, browser e server; worker em `public/`.
4. **Telas**
   - Lista responsiva com filtros/URL/paginação e estados.
   - Detalhe com abas e ficha técnica; instruções; configuração; histórico.
   - Formulário de agente (criar/editar) com seção de configuração inicial.
   - Formulário de nova versão; duplicar; excluir; alternar status.
   - 404 e error boundary.
5. **Testes**
   - Setup Vitest, msw node, testes de schemas, API, lista, formulários, detalhe.
   - Smoke Playwright desktop e mobile.
6. **Fechamento**
   - `bun run lint`, `check-types`, `format`, testes, build.
   - Atualizar `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.specs/INDEX.md`.
   - ADR em `adrs/`.
   - Relatório e commit.

## Critérios de aceite (resumo)

Cobrir CA-01..CA-22 da spec, com ênfase em: modo mock/real, fidelidade ao contrato, validações, histórico versionado, responsividade, acessibilidade, estados de UI e portões de QA.

## Riscos

- shadcn/Tailwind v4: seguir o CLI e os componentes gerados, sem reescrever à mão.
- Preview do Playwright pode exigir download de browser; se falhar, registrar e entregar o teste configurado.
- API real indisponível: modo real fica pronto, validado por contrato/inspeção.
- `apps/web` no monorepo: alias `@/` e resolução de tipos precisam funcionar em Vite, Vitest e `tsc`.
