# Plano — Automações de agentes no GitHub (issues, PR review e QA Claude) — MVP (Actions)

## 1) Contexto

- Spec: `./.specs/github-multi-agent-automations.md` (status rascunho, refinada em 2026-12-01).
- Objetivo (MVP): via **GitHub Actions** automatizar (1) comentário OpenCode em `issues.opened`, (2) doc de como criar issues via `gh`, (3) review OpenCode em `pull_request opened` com inline + resumo/recomendação, (4) QA Claude em `pull_request opened` com comentário estruturado e comandos do §12 da spec.
- Fora do MVP: webhooks externos; `pull_request_target` salvo justificativa; `synchronize` não incluído por padrão (ver §5).

## 2) Decisões fechadas (feature-concept)

- **1 (escopo do plano)**: detalhar (a) 3 workflows em `.github/workflows/`, (b) scripts auxiliares em `scripts/ci/` ou `.github/scripts/` **se necessários** (preferir scripts quando houver lógica JSON/parse complexa), (c) `permissions:` e eventos conforme spec.
- **2 (CLI no CI)**: executar **OpenCode CLI** e **Claude** via **`bunx`/`npm` no runner** (sem assumir ação de marketplace obrigatória). A instalação/execução exata fica no workflow (ex.: `bunx <pacote-ou-comando>` ou `npx ...`), documentando fallback no README do passo.
- **3 (prompts)**: versionar prompts/instruções em **`.github/agents-prompts/`** (ex.: `issue-opencode.md`, `pr-review-opencode.md`, `pr-qa-claude.md`). Workflows leem esses arquivos e montam o contexto (issue/PR/diff/comandos).
- **4 (secrets)**: usar nomes sugeridos na spec e marcar **“a confirmar no setup”**: `OPENCODE_API_KEY` (ou variável exigida pelo CLI OpenCode escolhido) e `ANTHROPIC_API_KEY` (ou equivalente Claude). Documentar em `.docs/DEVELOPMENT.md` sem valores.
- **5 (synchronize)**: **não incluir** `pull_request.synchronize` no MVP (apenas `opened`). Registrar como opcional/futuro no plano e na doc.

## 3) Arquivos a criar/alterar (previsto)

### 3.1 Workflows (a)

Criar em `.github/workflows/`:

1. `agent-issue-opencode.yml`
   - `on: issues: { types: [opened] }`
   - `permissions:` sugerido: `{ issues: write, contents: read }`
   - Passos: checkout (política segura), setup Bun/Node conforme repo, instalar/rodar OpenCode via `bunx`/`npm`, montar prompt com dados da issue, publicar comentário via `gh` com marcador `<!-- gh-agent-automation:issue-opencode -->` (idempotência: buscar comentário existente com marcador e editar; senão criar).
2. `agent-pr-review-opencode.yml`
   - `on: pull_request: { types: [opened] }` (MVP)
   - `permissions:` sugerido: `{ pull-requests: write, contents: read }`
   - Passos: checkout seguro (atenção a forks), obter diff/metadados (ex.: `gh pr diff`, API), rodar OpenCode via `bunx`/`npm` produzindo JSON (§7.2 da spec), publicar review (inline quando possível + fallback) e resumo com marcador `<!-- gh-agent-automation:pr-review-opencode -->` e linha `Recomendação: ...`.
3. `agent-pr-qa-claude.yml`
   - `on: pull_request: { types: [opened] }` (MVP)
   - `permissions:` sugerido: `{ pull-requests: write, contents: read }`
   - Passos: checkout, setup Bun, executar comandos do §12 da spec (registrar saídas), rodar Claude via `bunx`/`npm` produzindo JSON (§7.3), publicar/editar comentário com marcador `<!-- gh-agent-automation:pr-qa-claude -->` e seções RF-07.

### 3.2 Prompts (b, se aplicável)

Criar `.github/agents-prompts/`:

- `issue-opencode.md`
- `pr-review-opencode.md`
- `pr-qa-claude.md`
  Conteúdo: instruções em pt-BR, formato de saída esperado (JSON para review/QA), regras de idempotência/marcadores e tom.

### 3.3 Scripts auxiliares (b, condicional)

Se a lógica de parsing/publicação ficar complexa, criar em `scripts/ci/` (ou `.github/scripts/`):

- ex.: `post-pr-review-from-json.(ts|mjs|sh)`, `post-qa-comment-from-json.(ts|mjs|sh)`, `ensure-comment-with-marker.(...)`.
  Preferir TypeScript/Bun se integrar ao toolchain do repo; caso contrário shell + `gh api`. Registrar escolha no PR de implementação.

### 3.4 Documentação (c)

- `.docs/DEVELOPMENT.md`: adicionar seção **“Automações GitHub (agentes)”** com:
  - eventos (MVP), permissões, secrets sugeridos (`OPENCODE_API_KEY`, `ANTHROPIC_API_KEY`) marcados “a confirmar no setup”,
  - política de forks (sem segredos de LLM em PRs de forks),
  - como testar localmente de forma parcial (rodar scripts com envs mock, validar markdown),
  - referência aos marcadores e idempotência.
- `.docs/ARCHITECTURE.md`: se a árvore documentada listar workflows, incluir `.github/workflows/` (somente se criado) — ajustar texto “Implementado/Alvo” conforme realidade.
- Opcional: nota em `README` raiz apontando para `.docs/DEVELOPMENT.md#automações-github-agentes`.

## 4) Passos de implementação (ordem sugerida)

1. Criar branch de trabalho a partir da main atual (ex.: `feat/github-agent-automations`).
2. Criar `.github/agents-prompts/` com os 3 arquivos de prompt (contratos JSON embutidos nas instruções).
3. Implementar `agent-issue-opencode.yml` (fluxo A) + teste manual em issue de teste (repo com secrets configurados).
4. Implementar `agent-pr-review-opencode.yml` (fluxo C) + tratar fallback quando inline falhar; validar em PR de teste.
5. Implementar `agent-pr-qa-claude.yml` (fluxo D): rodar comandos §12, capturar logs resumidos, gerar comentário; validar em PR de teste.
6. Extrair scripts auxiliares se necessário (passo 3.3) para reduzir complexidade YAML.
7. Atualizar `.docs/DEVELOPMENT.md` (e `ARCHITECTURE.md` se aplicável).
8. Rodar portões locais relevantes (se tocar TS/Bun em scripts): seguir `.docs/QA.md` (lint/check-types/testes tocados). Workflows: revisão manual + opcional `actionlint` (se disponível) — documentar resultado.
9. Abrir PR descrevendo secrets necessários e limitações (forks, sem synchronize no MVP).

## 5) Critérios de pronto (alinhados à spec)

- CA-01..CA-07 da `./.specs/github-multi-agent-automations.md` atendidos ou explicitamente pendentes com motivo documentado.
- Nenhum segredo commitado; workflows com `permissions:` mínimas.
- Comentários/reviews em pt-BR com marcadores corretos e idempotência.

## 6) Riscos e mitigações

- **CLIs OpenCode/Claude**: nomes/pacotes e flags podem variar → no workflow usar comando configurável via env/variável e documentar no passo de setup; marcar secrets como “a confirmar no setup”.
- **Inline comments inválidos**: API rejeita linhas → sempre publicar resumo com marcador e listar falhas.
- **Forks/segredos**: não expor segredos → condicionais `if: github.event.pull_request.head.repo.fork == false` (ou equivalente) para jobs que usam LLM secrets; documentar comportamento.
- **Custo/tempo**: timeouts por job (sugestões na spec) e limitar contexto/diff quando grande (resumir arquivos muito grandes no prompt).

## 7) Fora do escopo deste plano (lembrar)

- Webhooks externos.
- `pull_request.synchronize`.
- Bloqueio obrigatório de merge por essas automações.
- Suíte E2E pesada no QA por padrão.
