# RULES.md

Processo de trabalho do repositório. Vale para humanos e agentes.

## 1. Ciclo de vida de uma feature

O caminho canônico é:

```
breakdown-specs  →  create-spec  →  refine-spec  →  implement-me
 (dividir)          (escrever)      (refinar)       (executar)
```

- **`breakdown-specs`** — quando o pedido é composto (um CRUD inteiro, um módulo com vários fluxos), divide em specs pequenas e independentes e gera o roadmap em `./.specs/INDEX.md`.
- **`create-spec`** — converte um prompt/ideia em `./.specs/<nome>.md` (kebab-case), espelhando `./.specs/_template.md`.
- **`refine-spec`** — completa e clarifica uma spec existente, sem mudar o intent.
- **`implement-me`** — executa **uma** spec de ponta a ponta.
- **`orchestrate-me`** — executa um **range** de specs em paralelo, um subagent por spec.

Regra: **uma feature por iteração** (uma spec por vez), respeitando a ordem do `./.specs/INDEX.md`.

## 2. Entrevista de requisitos é obrigatória

Antes de **planejar** ou **implementar**, carregue a skill **`feature-concept`** e conduza a entrevista profunda de requisitos até ter aceite explícito do usuário. Não invente requisitos em silêncio. Se o usuário disser "decida você", ofereça um **safe default**, explique a implicação e registre nas Q&As.

## 3. Planos

- Todo plano de execução vai para `./.plans/<spec-file-name>-plan.md` (ex.: `./.plans/login-oauth-plan.md`). Crie a pasta se não existir.
- O plano contém: **problema**, **abordagem**, **passos de implementação**, **critérios de aceite** e as **Q&As** da `feature-concept`.
- Se o plano mudar durante a implementação, atualize o arquivo.
- Valide o plano com o usuário antes de implementar quando o escopo não for trivial.

## 4. Specs

- Ficam em `./.specs/`. Nome em **kebab-case**, curto e descritivo.
- Estrutura e frontmatter seguem `./.specs/_template.md`; referência de nível de detalhe: `./.specs/foundation.md`.
- **Nunca sobrescreva uma spec existente sem pedir.** Use `refine-spec` para atualizar.
- Toda spec deve ter **critérios de aceite mensuráveis** e uma seção de **escopo "não inclui"**.
- O roadmap fica em `./.specs/INDEX.md`, em ordem de execução, com dependências e status.

> **Pendência conhecida:** `./.specs/_template.md`, `./.specs/foundation.md` e `./.specs/INDEX.md` ainda **não existem**. Crie-os via `create-spec`/`breakdown-specs` antes de rodar o ciclo completo.

## 5. Decisões arquiteturais (ADRs)

- Decisões arquiteturais relevantes viram um ADR em `./adrs/*.md` (crie a pasta se não existir).
- Cada iteração de `implement-me` entrega um ADR quando houver decisão arquitetural, com um resumo no relatório.

## 6. Skills por domínio

Conforme `AGENTS.md`, carregue as skills do domínio **antes** de implementar:

- **UI** → `frontend-design` + `web-design-guidelines` (obrigatórias).
- **React** → `vercel-react-best-practices`. **Next.js** → `next-best-practices`.
- **Banco/Postgres** → `supabase` / `supabase-postgres-best-practices`.
- **Testes** → `vitest` / `tdd` / `playwright`. **UI kit** → `shadcn`.
- Se não houver skill para o domínio, prossiga e registre a lacuna no plano.

## 7. Não assuma o "Alvo"

Itens marcados como **Alvo** em [`ARCHITECTURE.md`](./ARCHITECTURE.md) **não existem** no código. Confirme antes de depender deles e registre a dependência como risco/decisão.

## 8. Portões de qualidade

Antes de entregar qualquer iteração, rode os comandos de [`QA.md`](./QA.md). **Não prometa testes que não existem.**

## 9. Relatório de fim de iteração

Ao final de uma execução, entregue:

1. **Decisões arquiteturais** — ADR criado + resumo.
2. **Passos manuais de QA** da tarefa.
3. **Arquivos modificados.**
4. **Bibliotecas instaladas.**
5. **Racionais** das decisões/implementações/mudanças.

## 10. Commits e push

- Mensagens no padrão **Conventional Commits**.
- A skill `implement-me` referencia `bun run commit-and-push` (analisa mudanças, `git add -A`, commit com co-author e push). **Esse script ainda não existe** no `package.json` raiz — crie-o ou faça o commit manualmente seguindo o mesmo padrão.
- Se o push falhar por permissão/remote, o commit fica local — reporte a causa.

## 11. Idioma

Trabalhe, comente e documente em **português (pt-BR)**.
