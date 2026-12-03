---
title: Automações de agentes no GitHub (issues, PR review e QA com múltiplas plataformas)
status: rascunho
created: 2026-12-01
updated: 2026-12-01
owner: Equipe do produto
type: feature
---

# Automações de agentes no GitHub (issues, PR review e QA com múltiplas plataformas)

## 1. Contexto e problema

O repositório `my-turborepo` (monorepo Turborepo + Bun, apps `api`/`web`, docs em `.docs/`) precisa de **automações orientadas por agentes** integradas ao GitHub para reduzir atrito em triagem de issues, revisão de código em Pull Requests e garantia de qualidade, usando **múltiplas plataformas/CLIs** (ex.: **OpenCode CLI** e **Claude**/Claude Code em ambiente CI) de forma documentada e segura.

Hoje não há, neste repo, workflows versionados em `.github/workflows/` que acionem agentes em issues/PRs nem documentação consolidada para criar issues via automação com segredos configurados.

Restrições e referências: trabalhar em pt-BR, seguir `RULES.md`/`QA.md`, e não assumir itens “Alvo” como existentes sem confirmar no código (ver `AGENTS.md`).

## 2. Objetivo

Entregar uma especificação única e implementável para, via **GitHub Actions** (MVP), automatizar:

1. **Agente OpenCode em nova issue** (`issues.opened`): comentar na issue (e, quando permitido, sugerir/aplicar labels) com identificação clara de automação.
2. **Tool/capability para criar issues no GitHub**: documentação de configuração de token/segredos e uso padronizado (ex.: `gh`) para agentes criarem issues com permissões mínimas.
3. **Code review OpenCode em PR** (`pull_request` `opened`, MVP): comentários **inline** quando houver achados localizáveis e **comentário/resumo final** com recomendação explícita (**Aprovar** ou **Solicitar alterações**), publicado como review quando possível.
4. **QA Claude em PR** (`pull_request` `opened`, MVP): **um comentário** de QA com seções mínimas e **tentativa de executar comandos aplicáveis** no runner, registrando resultados.

## 3. Escopo

### 3.1 Inclui

- **Gatilhos (MVP)**: apenas **GitHub Actions**.
  - Item 1: `issues` com tipo `opened`.
  - Itens 3 e 4: `pull_request` com tipo `opened` (MVP). `synchronize` é opcional/futuro e deve ser decidido no plano.
  - Não usar `pull_request_target` salvo necessidade de segurança documentada e aprovada; preferir `pull_request`.
- **Item 1 — OpenCode em nova issue**: workflow prepara ambiente, invoca OpenCode CLI (ou integração documentada) com contexto da issue. Publicar **pelo menos um comentário** em pt-BR com marcador `<!-- gh-agent-automation:issue-opencode -->` e indicação de geração por automação; idempotência por edição desse comentário quando existir. Pode sugerir/aplicar labels se permitido; ações destrutivas não automáticas por padrão.
- **Item 2 — Criar issues via GitHub**: documentar em `.docs/DEVELOPMENT.md` (seção “Automações GitHub (agentes)”) como configurar credencial (ex.: `GH_TOKEN` ou token com `issues: write`), exemplo de `gh issue create`, proibição de segredos no repositório.
- **Item 3 — Code review OpenCode em PR**: obter diff/metadados; saída estruturada (§7) convertida em **review comments inline** quando houver posições válidas e **resumo final** com marcador `<!-- gh-agent-automation:pr-review-opencode -->`. Resumo deve declarar explicitamente `Recomendação: Aprovar`, `Recomendação: Solicitar alterações` ou `Recomendação: Comentário apenas`, com justificativa curta em pt-BR.
- **Item 4 — QA Claude em PR**: publicar/editar comentário com marcador `<!-- gh-agent-automation:pr-qa-claude -->` contendo seções mínimas de RF-07 e **Comandos executados**. Tentar comandos do §12 e registrar resultados; falhas de comando não impedem publicar a análise quando o agente produziu relatório (registrar erro).
- **Segurança**: GitHub Secrets, `permissions:` mínimas, não executar jobs que exigem segredos de LLM em PRs de forks (padrão seguro), segredos nunca em logs/comentários.
- **Documentação**: atualizar `.docs/DEVELOPMENT.md` (e `.docs/ARCHITECTURE.md` se forem criados arquivos em `.github/workflows/` relevantes para a estrutura documentada).
- **Webhooks externos**: **fora do MVP** (não implementar; podem ser citados como evolução futura).

### 3.2 Não inclui

- Webhooks externos no MVP.
- Branch protection obrigatória baseada apenas nessas automações nesta entrega.
- Marketplace de agentes ou UI dedicada.
- Execução obrigatória de suíte E2E completa no QA por padrão.
- Suporte a outros provedores de LLM além de OpenCode CLI e Claude nesta entrega.
- Ações destrutivas automáticas em issues/PRs sem regra explícita no plano.

## 4. Personas e fluxos principais

- **Mantenedor/colaborador**: abre issue/PR e recebe feedback automático em pt-BR, identificado como automação.
- **Automação (GitHub Actions)**: evento → checkout seguro → setup (Bun/Node conforme repo) → agente → publicação via API GitHub.
- **Agentes**: OpenCode para issue/review; Claude para QA (contratos em §7).

### Fluxo A — Issue criada (`issues.opened`)

1. Workflow executa conforme políticas (incluindo forks/segredos quando aplicável).
2. Agente OpenCode recebe contexto.
3. Publica/edita comentário com marcador `<!-- gh-agent-automation:issue-opencode -->`.

### Fluxo B — Criar issue via tool

1. Credencial com `issues: write` em ambiente autorizado.
2. Uso documentado de `gh issue create ...`.
3. Retorno de número/URL ao chamador.

### Fluxo C — PR aberto (`pull_request opened`, MVP)

1. Obter metadados/diff respeitando política de segredos/forks.
2. Agente OpenCode produz JSON (§7.2).
3. Publicar review (inline + evento quando possível) e/ou fallback com marcador `<!-- gh-agent-automation:pr-review-opencode -->`; resumo com recomendação explícita sempre presente.

### Fluxo D — QA em PR aberto (MVP)

1. Preparar ambiente (Bun e dependências conforme runner).
2. Executar comandos aplicáveis (§12) e coletar saídas resumidas.
3. Agente Claude produz JSON (§7.3); publicar/editar comentário com marcador `<!-- gh-agent-automation:pr-qa-claude -->`.

## 5. Requisitos funcionais

- **RF-01**: Workflow em `.github/workflows/` para `issues: [opened]` invocando agente OpenCode.
- **RF-02**: Pelo menos um comentário em pt-BR na issue com marcador `<!-- gh-agent-automation:issue-opencode -->` e indicação de automação; idempotência por edição.
- **RF-03**: `.docs/DEVELOPMENT.md` documenta criação/configuração de credencial para criar issues (ex.: `GH_TOKEN`, escopo `issues: write`), exemplo `gh issue create`, sem segredos no repo.
- **RF-04**: Workflow para `pull_request` tipo `opened` (MVP) para review; `synchronize` opcional/futuro documentado no plano se adotado.
- **RF-05**: Review com comentários inline quando houver posições válidas e resumo com marcador `<!-- gh-agent-automation:pr-review-opencode -->`; falhas de inline registradas no resumo.
- **RF-06**: Resumo final com linha explícita: `Recomendação: Aprovar`, `Recomendação: Solicitar alterações` ou `Recomendação: Comentário apenas`, justificativa curta em pt-BR.
- **RF-07**: Comentário QA com marcador `<!-- gh-agent-automation:pr-qa-claude -->` e seções: Resumo executivo; Código; Padrões; Funcionalidades; Guidelines; Segurança; Convenções; Funcionamento; Testes unitários; Testes E2E; Comandos executados.
- **RF-08**: No QA tentar executar comandos do §12 na ordem definida, registrar resultados; falha de comando não impede publicar análise quando houver saída do agente (registrar erro). Testes unitários/E2E completos não obrigatórios por padrão.
- **RF-09**: Saídas públicas em pt-BR, tom objetivo/profissional.
- **RF-10**: Documentação da política de forks: não executar jobs que exigem segredos de LLM em PRs de forks; comportamento restante documentado.

## 6. Regras de negócio

- **RN-01**: Segredos nunca em logs, comentários ou artefatos públicos; usar máscaras do GitHub Actions.
- **RN-02**: Permissões mínimas: issue workflow sugerido `{ issues: write, contents: read }`; workflows de PR sugeridos `{ pull-requests: write, contents: read }`. Ajustes extras apenas justificados e documentados.
- **RN-03**: Em forks, passos com `secrets.*` de provedores LLM não devem usar segredos (padrão GitHub); documentar skip/falha clara.
- **RN-04**: Idempotência por marcador HTML oculto correspondente; editar se existir, senão criar.
- **RN-05**: Review não deve recomendar aprovação sem sinalizar explicitamente riscos em arquivos sensíveis (ex.: `.github/workflows/*`, configs de segurança/segredos) — lista mínima refinada no plano.
- **RN-06**: Automações são orientativas; não substituem `QA.md`, critérios de aceite nem decisão humana de merge.

## 7. Modelo de dados e contratos internos (mínimo sugerido)

### 7.1 Artefatos

Workflow runs, metadados de issue/PR e diffs conforme acesso à API.

### 7.2 Contrato JSON interno — Review (OpenCode)

```json
{
  "summary": "texto em pt-BR",
  "verdict": "approve" | "request_changes" | "comment",
  "inline_comments": [
    { "path": "caminho/arquivo", "line": 42, "body": "texto em pt-BR" }
  ],
  "risk_flags": ["opcional"]
}
```

Se `verdict` for `approve` ou `request_changes`, o resumo deve refletir e o workflow tenta mapear para review do GitHub quando possível.

### 7.3 Contrato JSON interno — QA (Claude)

```json
{
  "summary": "texto em pt-BR",
  "sections": {
    "codigo": "...",
    "padroes": "...",
    "funcionalidades": "...",
    "guidelines": "...",
    "seguranca": "...",
    "convencoes": "...",
    "funcionamento": "...",
    "testes_unitarios": "...",
    "testes_e2e": "..."
  },
  "commands_executed": [
    { "command": "bun run lint", "exitCode": 0, "summary": "resumo curto" }
  ],
  "limitations": "opcional"
}
```

O workflow converte em comentário Markdown único com marcadores e seções fixas.

## 8. Contratos/API (alto nível)

- GitHub via `gh`/API: comentários, reviews com `event` e `comments` inline, labels conforme token.
- Eventos MVP: `issues.opened`, `pull_request.opened`. Secrets sugeridos (a confirmar no plano): `GITHUB_TOKEN` (automático), e para LLM ex.: `OPENCODE_API_KEY` / variável do OpenCode CLI, `ANTHROPIC_API_KEY` (ou equivalente Claude). Documentar em `.docs/DEVELOPMENT.md`.
- CLIs OpenCode/Claude executadas no runner com contexto em arquivos temporários e timeouts definidos no workflow.

## 9. Arquitetura e organização

- `.github/workflows/`: ex. `agent-issue-opencode.yml`, `agent-pr-review-opencode.yml`, `agent-pr-qa-claude.yml` (nomes finais no plano).
- Scripts auxiliares opcionais em `scripts/ci/` ou `.github/scripts/`.
- Documentação em `.docs/DEVELOPMENT.md` (seção “Automações GitHub (agentes)”). Ajustar `.docs/ARCHITECTURE.md` se a árvore documentada incluir `.github/workflows/`.
- ADR recomendado para escolhas relevantes de CLI/provider ou política de segurança de workflows.

## 10. Requisitos não funcionais

- Segurança: least privilege, revisão de alterações em `.github/workflows/*`, sem segredos em logs.
- Observabilidade: job summary com status e links quando aplicável.
- Custo/tempo: timeouts sugeridos (issue ~15 min, review ~20 min, QA ~25 min), ajustáveis no plano; QA sem suítes pesadas por padrão.
- Idempotência: marcadores §6/RN-04.
- Compatibilidade: `ubuntu-latest`, Bun/Node conforme toolchain do repo.

## 11. Critérios de aceite

- **CA-01**: Em issue de teste, workflow do item 1 executa ou falha de forma documentada; em sucesso há comentário com marcador `<!-- gh-agent-automation:issue-opencode -->`.
- **CA-02**: `.docs/DEVELOPMENT.md` documenta credencial para criar issues (`GH_TOKEN`/`issues: write`), exemplo `gh issue create`, sem segredos no repo.
- **CA-03**: Em PR de teste, comentário/resumo com marcador `<!-- gh-agent-automation:pr-review-opencode -->` e recomendação explícita; inline tentados/registrados ou publicados conforme viável (“Nenhum comentário inline gerado.” se nenhum).
- **CA-04**: Em PR de teste, comentário com marcador `<!-- gh-agent-automation:pr-qa-claude -->` com seções de RF-07 e “Comandos executados”.
- **CA-05**: Documentação descreve secrets sugeridos, permissões, eventos MVP (`issues.opened`, `pull_request.opened`), política de forks e ausência de webhook externo no MVP.
- **CA-06**: Nenhum segredo commitado; workflows com `permissions:` mínimas e `secrets.*`.
- **CA-07**: Plano em `.plans/` registra comandos exatos do QA (§12), política de `synchronize`, nomes de secrets LLM escolhidos e confirmação de webhook fora do MVP.

## 12. Testes e QA

Comandos padrão no QA (raiz, Bun), ajustáveis no plano:

1. `bun install --frozen-lockfile` (quando aplicável no runner; registrar se pulado)
2. `bun run lint`
3. `bun run check-types`

Opcionais se viável e documentado: `bun run --filter=api test`, `bun run --filter=web test`. Não executar por padrão: build completo pesado sem necessidade e **nenhum** E2E/Playwright pesado sem decisão explícita.

Validação manual: issue de teste, PR de teste, cenário de fork/ausência de secret LLM com comportamento documentado. Alterações em `.github/workflows/*` exigem revisão; `actionlint` opcional (documentar no plano). Código TypeScript/Bun novo deve seguir `.docs/QA.md`.

## 13. Riscos e dependências

- Custo/limites de APIs LLM; mitigar com timeouts e contexto limitado.
- Saídas variáveis; mitigar com prompts estruturados e revisão humana.
- Forks e segredos; mitigar com RN-03.
- Inline comments podem falhar; fallback para resumo.
- CLIs de agentes no runner; versões/instalação no plano.

## 14. Decisões e Q&As (entrevista feature-concept)

- **Q1**: uma única spec para os quatro itens.
- **Q2**: MVP só GitHub Actions; webhooks externos fora do MVP.
- **Q3**: OpenCode em issue pode comentar e sugerir/aplicar labels conforme permissões; sem ações destrutivas automáticas por padrão; marcador `issue-opencode`.
- **Q4**: doc de credencial para criar issues (`issues: write`), exemplo `gh issue create`, sem segredos no repo.
- **Q5**: review em `pull_request opened` (MVP); `synchronize` opcional; marcador `pr-review-opencode` e recomendação explícita.
- **Q6**: QA em `pull_request opened` (MVP); comandos §12; marcador `pr-qa-claude` e seções RF-07.
- **Q7**: forks sem segredos de LLM; saídas orientativas. **Defaults (2026-12-01)**: idempotência por marcadores, eventos/comandos acima, secrets sugeridos a confirmar no plano, permissões mínimas §6.

## 15. Referências

- `.docs/AGENTS.md`, `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.docs/RULES.md`, `.docs/QA.md`, `.docs/BUSNIESS.md`.
- GitHub Docs: Actions (`issues`, `pull_request`), permissões `GITHUB_TOKEN`, Reviews API, segurança em forks.
- Skills: `create-spec`, `refine-spec`, `implement-me`, `code-review`, `tdd`/`vitest`/`playwright` conforme aplicável.
