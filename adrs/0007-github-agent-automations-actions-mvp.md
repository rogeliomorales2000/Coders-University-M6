# 0007 — Automações de agentes no GitHub via GitHub Actions (MVP)

- **Status:** Aceito
- **Data:** 2026-12-01

## Contexto

O repositório precisava de automações orientadas a agentes para issues e Pull Requests (triagem, review e QA), com uso de OpenCode CLI e Claude em ambiente de CI, sem infraestrutura externa no MVP e respeitando segurança em forks/segredos.

## Decisão

- Adotar **GitHub Actions** como mecanismo principal (MVP): `issues.opened`, `pull_request.opened`.
- Versionar **prompts** em `.github/agents-prompts/` (pt-BR, contratos JSON para review/QA).
- Executar CLIs via **`bunx`/`npx`** no runner (sem ação de marketplace obrigatória nesta entrega).
- Idempotência de comentários via **marcadores HTML ocultos** por fluxo (`gh-agent-automation:*`).
- Política de segurança: **não executar** passos que dependem de segredos de LLM em PRs de forks; permissões mínimas por workflow.
- Documentar criação de issues via `gh` e segredos sugeridos (`OPENCODE_API_KEY`, `ANTHROPIC_API_KEY`, a confirmar) em `.docs/DEVELOPMENT.md`.

## Alternativas consideradas

- Webhooks externos como gatilho principal no MVP (descartado: escopo e operação maiores).
- `pull_request_target` como padrão (descartado: risco de segurança; não necessário no MVP).
- Incluir `pull_request.synchronize` desde o início (adiado: reduzir superfície e custo inicial).

## Consequências

- Comentários/reviews podem ser melhorados iterativamente ajustando prompts e workflows.
- Nomes/pacotes exatos dos CLIs OpenCode/Claude podem exigir ajustes nos workflows (“TODO”/placeholders até integração real).
- QA automático depende de segredos e de execução de `lint`/`check-types` no runner.
