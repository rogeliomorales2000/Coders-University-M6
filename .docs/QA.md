# QA.md

Portões de qualidade do repositório. Rode antes de entregar qualquer iteração. **Só valem os comandos que realmente existem** — não prometa testes que não foram implementados.

## 1. Portões na raiz (Turborepo)

```sh
bun run lint         # oxlint em todos os workspaces (via turbo)
bun run check-types  # checagem de tipos em todos os workspaces (via turbo)
bun run format       # Prettier (root)
bun run build        # build de todos os workspaces (via turbo)
```

> **Atenção:** a task `check-types` está declarada no `turbo.json`, mas **nenhum workspace define o script `check-types` hoje**. Enquanto isso, `bun run check-types` não checa nada. Ao criar/adjustar um workspace, adicione `"check-types": "tsc --noEmit"` (ou equivalente).

## 2. Portões do `apps/api`

```sh
bun run --filter=api lint       # oxlint --type-aware src/ test/
bun run --filter=api test       # Vitest (unit)
bun run --filter=api test:e2e   # Vitest (e2e)
bun run --filter=api test:cov   # cobertura
bun run --filter=api build      # nest build
```

## 3. Ordem recomendada

1. `bun run lint`
2. `bun run check-types`
3. `bun run format`
4. Testes do(s) workspace(s) tocado(s) — ex.: `bun run --filter=api test`
5. `bun run build`

## 4. Critérios de "pronto"

- Lint sem erros novos.
- Tipos sem erros (onde `check-types` existir).
- Código formatado (Prettier).
- Testes existentes passando; novos testes quando o comportamento for testável.
- Critérios de aceite da spec verificados.
- Sem depender de itens **Alvo** do `ARCHITECTURE.md` como se existissem.

## 5. Passos manuais

Quando a mudança afetar comportamento em execução (endpoint, tela, fluxo), registre no relatório os **passos manuais de QA** (URL, rota, payload, resultado esperado) para reprodução.
