---
name: refactor-hexagonal-slices
description: Refatora as vertical-slices do repo para o padrão arquitetural alvo (arquitetura em camadas com conceitos de hexagonal: interface, domain, application, infrastructure; use-cases isolando cada fluxo em uma única classe; request-handlers 1:1 com use-cases nos controllers). Use SEMPRE quando o usuário pedir para "refatorar as slices", "aplicar hexagonal (architecture) nas slices", "conformar as verticais ao padrão do projeto", "transformar os controllers em request handler pattern", "isolar os fluxos em use-cases", "procurar slices que não seguem a arquitetura", "deixar as slices no padrão interface/domain/application/infrastructure", "refatorar a camada de application em use-cases", ou mencionar que "os endpoints viram classes por endpoint com 1:1 handler→use-case". A skill audita todas as slices atuais contra o padrão-alvo, monta plano, refatora via pipeline de 6 subagentes (audit → plano → execução → QA → commit/push → PR) e entrega o repo conforme as regras de RULES.md/QA.md. NÃO use para implementar features novas (é implement-me) nem para criar specs (create-spec).
---

# Refactor Hexagonal Slices

Skill de **refatoração arquitetural** das vertical-slices do repositório. Você impõe o **padrão-alvo** do projeto — arquitetura em camadas com conceitos de hexagonal architecture — em todas as slices que hoje não o seguem, de forma orquestrada:

1. Um agente **audita** e acha os pontos de divergência (fase 1);
2. Um segundo agente monta o **plano** de refatoração (fase 2);
3. Um terceiro **executa** o plano (fase 3);
4. Um quarto roda os **gates de qualidade** (fase 4);
5. Um quinto faz **commit e push** (fase 5);
6. Um sexto **abre/prepara o PR** (fase 6).

O agente principal atua como **orquestrador**: garante contexto, ordem das fases, guardrails de git e o relatório final. Cada fase é delegada a um **subagente** (`Task`), com artefatos de handoff gravados em `./.orchestration/refactor-<id>/`.

## Padrão-alvo (normativo)

Este é o padrão arquitetural do projeto. Toda slice **deve** obedecê-lo; o audit (fase 1) verifica a conformidade contra ele.

### Camadas de cada vertical slice (por endpoint)

- **`interface`** — Request Handlers (um por endpoint), responsáveis por **HTTP**: ler/validar request, chamar o use-case, montar a `NextResponse` e os códigos de erro padronizados (`{ error: { code, message, fields? } }`). Nunca conhece SQL/DB.
- **`application`** — Use Cases (um por fluxo), que orquestram a lógica do fluxo usando apenas **ports** (interfaces) do domain. Nunca conhece Next.js/HTTP/SQL. Cada fluxo isolado em **uma única classe**.
- **`domain`** — Entidades, value objects, regras puras e **ports** (interfaces que a infra implementa: `UserRepository`, `SessionRepository`, `EmailService`, `TokenService`, `PasswordHasher`). Não depende de nenhuma outra camada.
- **`infrastructure`** — Adapters que implementam os ports do domain/application (repos Postgres, bcrypt, cookies, email providers). Não contém regra de negócio.

### Regras estruturais

- **Regra de dependência**: `interface → application → domain`, e `domain` é o centro. `infrastructure` implementa os ports do `domain`/`application`. Nada aponta "para fora"; ports apontam para dentro.
- **1:1 Request Handler ↔ Use Case**: cada endpoint tem **uma** classe de request handler e **uma** classe de use-case.
- **`route.ts` delegado fino**: o arquivo em `app/api/v1/<feature>/<fluxo>/route.ts` exporta o método HTTP (`POST`, `GET`, …) delegando ao request handler — mantendo a assinatura e os `route.spec.ts` atuais funcionando sem reescrita da suíte.
- **DI por constructor**: use-cases recebem ports por constructor; request handlers recebem a factory/instância do use-case. Preservar ganchos de teste existentes (ex.: `setEmailService`/`setSessionService`).

### Layout de diretórios

Cada endpoint vira uma slice sob `apps/api/src/<feature>/<fluxo>/`, com o `route.ts` original virando delegado:

```
apps/api/
├── app/api/v1/<feature>/<fluxo>/route.ts                 # delegate fino → RequestHandler
└── src/<feature>/<fluxo>/
    ├── interface/<fluxo>.request-handler.ts             # XxxRequestHandler
    ├── application/<fluxo>.use-case.ts                  # XxxUseCase
    ├── domain/                                          # entidades/ports específicos do fluxo (se houver)
    └── infrastructure/                                  # adapters específicos do fluxo (se houver)
```

Código compartilhado entre fluxos da mesma feature vive em um **core** da feature (não por slice):

```
apps/api/src/<feature>/core/
    ├── domain/          # entidades + ports (UserRepository, SessionRepository, EmailService, TokenService, PasswordHasher)
    ├── application/     # use-cases/ports compartilhados entre fluxos (se existirem)
    └── infrastructure/  # adapters do core (postgres repos, bcrypt, email providers, cookies)
```

- Um fluxo que só tem `interface`+`application` (reusando o core) é **válido** e esperado.
- O que hoje vive em `apps/api/lib/auth/*` e `apps/api/lib/db.ts` deve ser absorvido pelo core da feature correspondente (ou por `src/shared` quando for transversal a mais de uma feature). Nada de regra de negócio fora de `src/`.
- Alias `@/*` já mapeia da raiz de `apps/api` (`"@/*": ["./*"]`), então imports `@/src/<feature>/...` funcionam sem mexer em tsconfig.

### Nomeclatura e convenção de código

- `XxxRequestHandler` para handlers, `XxxUseCase` para use-cases.
- Use-cases/handlers em `class`; infra/adapters podem ficar como funções quando não guardam estado.
- Texto/erros continuam en-us e no formato de erro padronizado do projeto.
- Identificadores, mensagens de commit e ADRs em en-us (conforme `DEVELOPMENT.md`).

### Contrato de testes

- `route.spec.ts` (Vitest) existentes continuam cobrindo o endpoint via `route.ts` delegado — não reescreva a suíte inteira na refatoração.
- Quando o execute (fase 3) mover lógica para use-cases/handlers, preserve/adéque os tests que quebrarem por import, e registre a cobertura de use-case/handler no plano se valer a pena.
- Não prometa testes que não existem (ver `QA.md`).

## Entrada

O usuário pede a refatoração (ex.: "refatorar as slices", "aplicar hexagonal nas slices", "rodar o padrão arquitetural nas verticais"). Mas a invocação pode restringir o escopo:

- Sem escopo → auditar **todas** as slices do repo.
- Escopo explícito → ex.: "só o auth", "apenas sign-in e sign-up", "a slice X".

## Fluxo orquestrado — 6 agentes

O orquestrador resolve o escopo, cria o run-dir `./.orchestration/refactor-<id>/` (ex.: `refactor-2026-09-21-auth`) e dispara as fases **em sequência** (cada fase só começa quando a anterior concluiu — há dependência de artefatos). Os artefatos de handoff seguem este nome fixo:

```
./.orchestration/refactor-<id>/
├── 01-audit-report.md      # saída da fase 1 (divergências)
├── 02-plan.md              # saída da fase 2 (plano)
├── 03-done.md              # saída da fase 3 (execução: arquivos alterados)
├── 04-qa-results.md        # saída da fase 4 (gates)
├── 05-commit.md            # saída da fase 5 (commits/push)
└── 06-pr.md                # saída da fase 6 (PR/compare)
```

### Fase 0 — Contexto (orquestrador)

1. Leia `./AGENTS.md`, `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.docs/RULES.md`, `.docs/QA.md`.
2. Leia este padrão-alvo (seção acima) e os ADRs mais recentes de arquitetura para não contradizer decisões.
3. Prepare o ambiente de git (guardrails da seção abaixo) **antes** de disparar qualquer subagente.
4. Identifique as slices candidatas: diretórios com `route.ts`/`route.spec.ts` em `apps/api/app/api/v1/**` (e equivalentes em outras apps se existirem).

### Fase 1 — Agente de auditoria (find bugs)

Dispara `Task` com `subagent_type: "explore"` (leitura intensa; **não** altera arquivos). O prompt deve pedir:

```text
Você é o AUDITOR de refatoração de vertical-slices. NÃO modifique código.

1) Leia .agents/skills/refactor-hexagonal-slices/SKILL.md (seção "Padrão-alvo") e .docs/ARCHITECTURE.md e .docs/DEVELOPMENT.md.
2) Encontre TODAS as vertical-slices do repo (dirs com route.ts; ex.: apps/api/app/api/v1/<feature>/<fluxo>/route.ts) e o código compartilhado (ex.: apps/api/lib/**).
3) Audite cada slice contra o padrão-alvo e reporte, POR SLICE: camadas presentes/ausentes (interface/domain/application/infrastructure), onde está a lógica de negócio hoje (ex.: dentro do route.ts handler, em lib/**), falta de use-case (fluxo não isolado em classe), falta de request handler (controller inline), instruções de dependência violadas, layout fora do esperado (código fora de src/<feature>/<fluxo>).
4) Conclua com uma lista priorizada de PONTOS DE FALHA/DIVERGÊNCIA (severidade alta/média/baixa) e o esforço relativo de cada refatoração (pequena/média/grande).
5) Grave o relatório em ./.orchestration/refactor-<id>/01-audit-report.md (use o formato do template abaixo) e retorne: resumo das divergências + lista de pontos por slice.
```

Formato do `01-audit-report.md`:

```markdown
# Auditoria de conformidade arquitetural

- **Data**: <data>
- **Escopo**: <todas | escopo informado>

## Slices auditadas

| Slice | Conforme? | Problema | Severidade | Esforço |
| ----- | --------- | -------- | ---------- | ------- |

## Pontos de falha (priorizados)

1. <slice> — <divergência> — <severidade>
   ...
```

### Fase 2 — Agente de plano

Dispara `Task` com `subagent_type: "general"` (não altera código). Prompt:

```text
Você é o PLANEJADOR da refatoração de vertical-slices. NÃO altere código — só escreva o plano.

1) Leia ./.orchestration/refactor-<id>/01-audit-report.md e .agents/skills/refactor-hexagonal-slices/SKILL.md (padrão-alvo completo).
2) Monte um plano de refatoração executável, POR SLICE: o que mover para onde (src/<feature>/<fluxo>/{interface,application,domain,infrastructure}), quais classes criar (XxxRequestHandler / XxxUseCase), quais ports/adapters criar/absorver no core da feature, quais imports/rotas ajustar, quais testes preservar/adaptar.
3) Defina a ORDEM de execução (menor esforço e maior dependência primeiro; core antes dos slices que o usam).
4) Grave em ./.orchestration/refactor-<id>/02-plan.md (passos verificáveis, com paths concretos) e retorne: resumo do plano, ordem das etapas, riscos.
```

### Fase 3 — Agente de execução

Dispara `Task` com `subagent_type: "general"`. **Não commita nem faz push — deixa a árvore suja.** Prompt:

```text
Você é o EXECUTOR da refatoração de vertical-slices. Aplique o plano ./.orchestration/refactor-<id>/02-plan.md.

1) Leia o SKILL.md da skill (padrão-alvo), o plano e o relatório de auditoria.
2) Refatore de fato: crie src/<feature>/<fluxo>/{interface,application,domain,infrastructure}, os core da feature, os XxxRequestHandler/XxxUseCase, absorva lib/** no core, ajuste route.ts para delegar fino e ajuste imports/rotas/tests afetados — SEM QUEBRAR a assinatura de export dos route.ts (specs continuam importando POST/GET de ./route).
3) Siga as convenções do código ao redor e os conceitos do padrão-alvo (1:1 handler↔use-case; ports no domain; adapters na infra; interface só HTTP).
4) NÃO rode git add/commit/push. NÃO rode os gates de QA — isso é a fase 4. Não altere código fora do escopo do plano.
5) Grave em ./.orchestration/refactor-<id>/03-done.md: status, arquivos criados/alterados/movidos (paths), classes novas (handler↔use-case), ports/adapters do core, testes ajustados. Retorne: resumo, lista de arquivos alterados, pendências.
```

### Fase 4 — Agente de QA

Dispara `Task` com `subagent_type: "general"`. **Roda gates, não altera código além de fixes autorizados.** Prompt:

```text
Você é o guardião de QUALIDADE da refatoração. Rode os gates do projeto contra o working tree.

1) Leia .docs/QA.md. Rode os comandos implementados na ordem (o que existir):
   - bun run lint
   - bun run check-types
   - bun run format (formata apenas o que a refatoração tocou, se preciso)
   - bun run test  (se a suíte exigir banco local, informe)
2) Se um gate falhar por causa da refatoração, corrija APENAS o defeito (imports, types, lint) — sem mudanças de escopo e sem commit.
3) Grave em ./.orchestration/refactor-<id>/04-qa-results.md: cada gate, status (pass/fail), fix aplicado, evidência (últimas linhas do comando). Retorne: gates executados e status final.
```

> Se a infra local for necessária e não estiver de pé, o orquestrador pode subir via `bun run infra:up` antes de disparar a fase 4.

### Fase 5 — Agente de commit e push

Antes de disparar, o **orquestrador** valida os guardrails de git (identity, `git ls-remote origin`) e exporta o PATH com o workaround do hook. Dispara `Task` com `subagent_type: "general"`. Prompt:

```text
Você é o COMMITER da refatoração de vertical-slices. Faça commit e push do trabalho da fase 3.

1) Leia ./.orchestration/refactor-<id>/03-done.md → lista de arquivos da refatoração.
2) Confira git status/diff; stagie APENAS os arquivos da refatoração (paths do 03-done.md). NÃO commite ruído não relacionado.
3) Rode os guardrails: git config user.name / user.email respondem; git ls-remote origin autentica; URL do remote NÃO contém token.
4) Commit em uma mensagem Conventional Commits en-us (ex.: refactor(api): conform auth slices to hexagonal architecture), mensagem no padrão do repo, com o trailer Co-authored-by: Joaldo Lima <jasmon.rogelio@uni9.edu.br>.
5) git push origin <branca atual>.
6) Grave em ./.orchestration/refactor-<id>/05-commit.md: mensagem, arquivos commitados, estado do push (ok / falha + causa). Retorne resumo.
```

> Hook no caminho (repo usa lefthook → commit-msg → bunx commitlint; o bunx só existe em `~/.bun/bin` e o commitlint quebra no node do sistema). Antes de todo git commit, exporte:

```bash
mkdir -p /tmp/opencode/pathwrap
printf '#!/bin/sh\nexec /home/izanami/.bun/bin/bun "$@"\n' > /tmp/opencode/pathwrap/node
chmod +x /tmp/opencode/pathwrap/node
export PATH="/tmp/opencode/pathwrap:$HOME/.bun/bin:$PATH"
```

Se o push falhar por permissão/remote, o commit fica local — registre a causa; não force nada.

### Fase 6 — Agente de PR

Dispara `Task` com `subagent_type: "general"`. O resultado depende do modo git:

- **Em branch de feature** (`git rev-parse --abbrev-ref HEAD` ≠ `main`) e com `gh` disponível → abra PR de verdade: `gh pr create --base main --title "..." --body "..."` (título en-us conventional) e grave a URL.
- **Na `main`** ou sem `gh` (comum neste repo) → prepare o PR de forma degradada: gere o corpo do PR (resumo, arquivos mudados, gates, ADRs) e a compare URL do GitHub:
  `https://github.com/rogeliomorales2000/Pos-graduacao-inech-CRM---Coders-University-m4/compare/main...HEAD` (complete o owner/repo do remote `origin` dinamicamente).
- Grave em `./.orchestration/refactor-<id>/06-pr.md`: modo usado, título/body proposto, URL ou compare link, e por que não abriu via gh (se for o caso). Retorne o resumo.

## Guardrails de git (orquestrador, antes de qualquer fase de git)

1. `git config user.name` e `git config user.email` **respondem**; se não, pare e avise (config local/global pode não existir nesta máquina).
2. `git ls-remote origin` **autentica sem erro** — se falhar, não há credencial válida; pare e reporte.
3. O remote `origin` **jamais** contém token na URL; credencial fica só em `~/.git-credentials`. Nunca logue/cite token (`ghp_…`/`github_pat_…`).
4. Exporte o PATH com o workaround do hook antes de qualquer `git commit`.
5. Não use `git push --force`, `git rebase -i` nem sideways — siga os comandos do repo.

## Lembrete operacional

- **Faça, não apenas diga**: a refatoração exige arquivos reais em `src/<feature>/<fluxo>/` e gates rodados de verdade.
- Fases 1–4 não committam; fases 5–6 são controladas pelos guardrails. Entre fases, você **orquestra** — conferindo artefatos e reportando avanço ao usuário.
- Se um gate/QA revelar decisão bloqueante, volte ao usuário (pode usar `feature-concept` para grilar o escopo) — nunca decida sozinho uma mudança de padrão.
- Deixe o repo consistente: `.plans/` (se criado), `./adrs/` com **um ADR novo** descrevendo a decisão de conformidade hexagonal e o padrão-alvo, `./.orchestration/refactor-<id>/` registrado, commit+push ok (ou causa reportada) e o PR/compare entregues no relatório final.
