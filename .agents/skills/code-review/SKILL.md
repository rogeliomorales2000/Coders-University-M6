---
name: code-review
description: Revisa um Pull Request do GitHub recebendo o link do PR como parâmetro — busca o diff, revisa sob múltiplas dimensões (pattern, performance, bug/functionality, readability, componentes acessíveis, i18n, QA/testes, a11y, security, error handling, scope…), posta comentários inline no formato Conventional Comments, posta um comentário geral no final e decide APPROVE ou REQUEST_CHANGES (nunca neutro). Use SEMPRE que o usuário disser "revisar esse PR <url>", "code review do PR", "review this PR", "faz a review do PR", aprovar/reprovar um PR, ou colar um link de pull request pedindo revisão de código — mesmo que não diga a palavra "review".
---

# Code Review de Pull Requests

Recebe o **link de um PR do GitHub** como parâmetro e realiza uma revisão de código
completa e postada no próprio PR. A skill orquestra a revisão em etapas e delega a
análise profunda ao subagente **`code-reviewer`** (via `Task`), mantendo aqui a
responsabilidade de buscar o PR, decidir o veredito, postar os comentários e reportar.

## Regra de veredito (não-negociável)

- Se houver **pelo menos um comentário `[issue]`** (severity `blocking`) → **`REQUEST_CHANGES`**.
- Caso contrário → **`APPROVE`**.
- **Nunca** deixe a revisão neutra. Não existe "apenas comentar": o veredito final é
  sempre `APPROVE` ou `REQUEST_CHANGES`. Comentários `suggestion`/`nitpick`/`praise`/
  `question` são não-bloqueadores e não mudam o veredito para REQUEST_CHANGES.

## Entrada

- Parâmetro: link do PR, ex. `https://github.com/<owner>/<repo>/pull/<n>`.
- Também aceita `<owner>/<repo>#<n>` ou `<owner>/<repo> pull <n>`.
- Extraia `<owner>`, `<repo>` e `<n>` (número do PR).

## Dimensões de revisão

Revise **todas** as dimensões abaixo em cada mudança relevante:

1. **Pattern** — arquitetura e padrões do projeto: ADRs (`adrs/*`), vertical slices
   hexagonais (`src/<feature>/<fluxo>/{interface,application,domain,infrastructure}`),
   1:1 RequestHandler↔UseCase, ports no domain, route.ts delegate fino, DI por constructor.
2. **Performance** — N+1 queries, loops com acesso a banco, re-render/re-memo
   desnecessários, cache, análise de complexidade, bundle.
3. **Bug / Functionality** — lógica incorreta, edge cases, race conditions, estado,
   erros engolidos, comportamento divergente entre ambientes.
4. **Readability** — nomes, complexidade cognitiva, dead code, duplicação.
5. **Componentes acessíveis** — componentes de UI reutilizáveis: labels, roles,
   estados de foco, `aria-*`, HTML semântico na camada de componente.
6. **I18n** — strings hardcoded, locale, formatação de data/número/moeda, e o idioma
   do produto (**en-us**).
7. **QA / Testes** — presença e qualidade de testes unitários, integração e/ou E2E no
   PR; se o comportamento mudou e (0) testes novos/existentes cobrem; se um bug real
   seria pego pela suíte. **Análise estática apenas** — não rode a suíte localmente.
8. **A11y** — acessibilidade geral da página/fluxo: navegação por teclado, contraste,
   foco visível, ordem de leitura (overlaps com 5, mas 5 é nível de componente e 8 nível
   de fluxo/página).

**Não se limite a essas 8.** Também verifique (se aplicável): **security** (injeção SQL,
secrets em código, authz, sanitização, exposure de dados), **error handling** (formato
padronizado `{ error: { code, message, fields? } }`), **API contract / breaking changes**,
**scope creep** (arquivos fora do propósito do PR), **dependencies/riscos** e
**naming/conventions** do repo. Qualquer achado relevante entra na revisão.

## Formato de comentário (Conventional Comments)

Cada comentário inline e cada item do sumário usa:

```
[label]: (container) severity: mensagem
```

- **label**: `issue` (bloqueante) | `suggestion` | `nitpick` | `praise` | `question`.
- **container**: uma dimensão (`pattern`, `performance`, `bug/functionality`,
  `readability`, `a11y`, `i18n`, `qa`, `security`, `error handling`, …).
- **severity**: `blocking` (somente em `issue`) | `non-blocking`.

Regras:

- **`[issue]`** → blocking → força `REQUEST_CHANGES`. Use apenas para defeito/risco real
  que deve ser corrigido antes do merge.
- **`[suggestion]`** e **`[nitpick]`** → melhorias não-bloqueantes.
- **`[praise]`** → algo bem feito (é bom registrar o positivo; não conta como bloqueio).
- **`[question]`** → pedido de esclarecimento (não-bloqueante).
- Comentários **postados no PR em en-us** (repo usa en-us no texto exposto). O corpo da
  skill/artefatos internos pode ficar em pt-br.

Exemplos:

```
[issue]: (performance) blocking: `findUserByEmail` is called inside a loop (N+1). Hoist the lookup above the loop and batch the query.
[suggestion]: (readability) non-blocking: rename `d` to `data` so the purpose is clear.
[praise]: (qa) non-blocking: good coverage of the expired-token path.
[question]: (pattern) non-blocking: does this need to live in the route handler, or should it go through a use-case?
```

## Fluxo orquestrado

Crie o run dir `./.orchestration/code-review/<owner>.<repo>-<pr>/` e guarde os artefatos:

```
./.orchestration/code-review/<owner>.<repo>-<pr>/
├── 01-pr-context.md      # metadata do PR + lista de arquivos (fase 1)
├── pr.diff               # diff completo do PR (fase 1)
├── 02-review-findings.md # findings do subagente code-reviewer (fase 2)
├── 03-posted.md          # o que foi postado + links (fase 4)
└── 04-report.md          # relatório final p/ o usuário (fase 5)
```

### Fase 1 — Contexto do PR

Resolva a auth (ver "Guardrails de segurança") e busque os dados e o diff:

- Se `gh` existir:
  ```bash
  gh pr view <url> --json number,title,author,baseRefName,headRefName,mergeable,reviewDecision,files,commits
  gh pr diff <url> > <run-dir>/pr.diff
  ```
- Se `gh` não existir (fallback REST, token via `$GITHUB_TOKEN`):
  ```bash
  curl -fsSL -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
    https://api.github.com/repos/<owner>/<repo>/pulls/<n> -o <run-dir>/pr.json
  curl -fsSL -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github.diff" \
    https://api.github.com/repos/<owner>/<repo>/pulls/<n> -o <run-dir>/pr.diff
  curl -fsSL -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json" \
    https://api.github.com/repos/<owner>/<repo>/pulls/<n>/files -o <run-dir>/pr-files.json
  ```
- Grave `01-pr-context.md` com: número, título, autor, base/head branch, mergeable,
  reviewDecision, lista de arquivos mudados (path + status + +/-), e os commits.

Se **nenhum** método de busca funcionar (sem token válido/sem credencial), pare e
reporte; não invente o conteúdo do PR.

### Fase 2 — Revisão profunda (subagente `code-reviewer`)

Dispa `Task` com `subagent_type: "code-reviewer"`, passando o run dir e instruindo a
ler `01-pr-context.md` + `pr.diff` (+ arquivos tocados) e produzir
`02-review-findings.md` (a estrutura está definida no agente). O subagente **não**
posta nada — só analisa e grava findings.

Confira o artefato: se o subagente não retornar conteúdo utilizável, re-dispare uma vez
ou complete a análise você mesmo — nunca poste uma revisão vazia.

### Fase 3 — Decisão do veredito

- Leia `02-review-findings.md`. Se existir **qualquer** comentário com rótulo `[issue]`
  (ou severity `blocking`) → **`REQUEST_CHANGES`**.
- Senão → **`APPROVE`**.
- Grave essa decisão no início do relatório (fase 5).

### Fase 4 — Postar no PR

1. **Montar o payload de review** (inline + body + event). O body é o sumário executivo;
   o event é `REQUEST_CHANGES` ou `APPROVE`:
   ```json
   {
     "body": "<sumário em 2-4 frases: o que foi revisado, temas principais>",
     "event": "REQUEST_CHANGES",
     "comments": [
       { "path": "<file path no repo>", "line": <linha na versão nova>, "side": "RIGHT",
         "body": "[issue]: (performance) blocking: ..." }
     ]
   }
   ```
2. **Enviar o review** (cria os comentários inline em thread no diff):
   ```bash
   gh api -X POST repos/<owner>/<repo>/pulls/<n>/reviews --input <payload.json>
   # fallback REST:
   curl -fsS -X POST -H "Authorization: Bearer $GITHUB_TOKEN" \
     -H "Accept: application/vnd.github+json" \
     https://api.github.com/repos/<owner>/<repo>/pulls/<n>/reviews \
     -d @<payload.json>
   ```
3. **Comentário geral no final** (resumo completo: o que aprovou/critica, checklist por
   dimensão, lista de issues/blocking e o veredito) — vírgula em `issues/<n>/comments`:
   ```bash
   jq -n --arg b "$(cat <sumario.md>)" '{body: $b}' > <sumario.json>
   gh api -X POST repos/<owner>/<repo>/issues/<n>/comments --input <sumario.json>
   # fallback REST: curl ... /issues/<n>/comments -d @<sumario.json>
   ```
4. **Fallback de posição inline** — cada comentário pode falhar com
   `line must be part of the diff` (ex.: linha colada em contexto, hunk já mesclado):
   - Retente usando `position` (número do hunk do diff) em vez de `line`/`side`;
   - Se a linha for de um trecho **removido**, use `side: "LEFT"`;
   - Se ainda falhar, **mova o comentário para o sumário geral** com o marcador
     `[moved to summary]` e continue. Nunca descarte um `[issue]` silenciosamente.
5. Grave `03-posted.md`: evento enviado, contagem/paths dos inline postados, `[moved to summary]`
   (se houver), URL do review e do comentário geral (via `gh api .../pulls/<n>/reviews` e
   `.../issues/<n>/comments`), e o link aberto do PR.

> Se postar for impossível em definitivo (sem `gh` e sem token com `pull-requests: write`):
> gere a revisão em modo degradado — grave `03-posted.md` com o corpo pronto para colar
> (inline + geral + veredito) e informe o usuário com o caminho. Não finja que postou.

### Fase 5 — Relatório

Grave `04-report.md`: link do PR, veredito (APPROVE/REQUEST_CHANGES), nº de comments por
rótulo, dimensões com achados, `[moved to summary]`, pendências de contexto (ex.: CI não
verificado). Retorne ao usuário: veredito + nº de achados + links.

## Guardrails de segurança

- **Token nunca em texto**: leia do credential helper sem ecoar. Exemplo (sem imprimir):
  ```bash
  GITHUB_TOKEN=$(python3 - <<'PY'
  import os,re
  p=os.path.expanduser("~/.git-credentials")
  m=re.search(r'https://([^@]+)@github\.com', open(p).read())
  print(m.group(1) if m else "")
  PY
  )
  export GITHUB_TOKEN
  ```
- **Nunca**: logar/ecoar o token, colocá-lo na URL do remote/API, gravá-lo em arquivos
  versionados, nem enfiá-lo no histórico (evite `gh api`/`curl` em comandos persistidos
  com `-H "Authorization: Bearer ..."` literal).
- Prefira `gh` (usa a credencial dele próprio) e só use o token como fallback REST.
- Não faça `force-push`, `rebase -i` nem altere nada do PR — a revisão é somente-leitura.
- Se um `[issue]` depender de dado que você não tem (ex.: performance em produção),
  registre como `[question]` primeiro ou decline se não der para revisar com segurança.

## Consistência do repo

- Texto exposto/comentários do PR em **en-us**; erro via formato padronizado do repo.
- Se a revisão tocar decisões de arquitetura, sugira ADR (não crie automaticamente).
- Artefatos de revisão ficam em `.orchestration/code-review/<owner>.<repo>-<pr>/` e não
  devem conter segredos.
