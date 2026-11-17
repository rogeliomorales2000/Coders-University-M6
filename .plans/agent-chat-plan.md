# Plano — Chat de agentes com LangChain + Ollama

Spec: [`.specs/003-agent-chat.md`](../.specs/003-agent-chat.md)
Depende de: [`.specs/agents-crud.md`](../.specs/agents-crud.md)

**Status:** implementado em 2026-11-17; commits de fechamento pendentes.

## Problema

Antes desta entrega, o CRUD de agentes não tinha implementação real no `apps/api` e o produto não permitia conversar com um agente. A engine de conversação passou a ser LangChain + Ollama, com histórico persistido e streaming SSE.

## Abordagem

1. Concluir o CRUD da spec 001 com Prisma Client integrado ao NestJS.
2. Adicionar o modelo de conversas/mensagens e a migração.
3. Criar o módulo `chat` com CRUD de conversa e stream SSE usando `ChatOllama`.
4. Adicionar a aba Chat no console web, incluindo MSW e testes.
5. Rodar os portões de QA, atualizar docs/ADR e commitar por etapa.

## Passos de implementação

### Fase 1 — Persistência e CRUD de agentes

- [x] Alterar a saída do Prisma Client para `apps/api/src/generated/prisma` e ajustar `.gitignore`, `.prettierignore`, lint e scripts.
- [x] `PrismaService` com `@prisma/adapter-pg`, fail-fast de `DATABASE_URL` e disconnect no shutdown.
- [x] Módulo `agents` em camadas com use-cases de agente/configuração.
- [x] `PrismaAgentRepository` com transações de versionamento/ativação e mapeamento de conflitos.
- [x] Schemas Zod, `StandardSchemaValidationPipe`, presenters e controller REST.
- [x] Testes unitários dos use-cases/validações e e2e com PostgreSQL.

### Fase 2 — Chat backend

- [x] Modelos `Conversation`/`Message` no schema, enums, relações, índices e migração.
- [x] `ConversationRepository`, `ChatModelPort` e use-cases de conversa/stream.
- [x] Adapter `LangChainOllamaChatModel` com `ChatOllama`, resolução de modelo e opções.
- [x] Registry de streams em memória e tratamento de abort/erro.
- [x] Controller `@Sse(..., { method: POST })`, validação e erros `400/404/409/503`.
- [x] Testes unitários e e2e com adapter fake.
- [ ] Validação manual com Ollama real — o primeiro carregamento do modelo em CPU excedeu o timeout nesta máquina; o adapter e `listModels()` funcionam.

### Fase 3 — Web

- [x] Tipos, API client e hooks de conversas/stream.
- [x] Componentes da aba Chat (lista, histórico, composer, stop, erros, responsivo).
- [x] Integração da aba no detalhe com `?tab=chat&conversation=<id>`.
- [x] MSW com conversas e streaming simulado.
- [x] Testes Vitest da aba e do cliente SSE.
- [ ] Playwright específico do chat — coberto por Vitest nesta entrega; o smoke Playwright existente continua focado em agentes.

### Fase 4 — Fechamento

- [x] Atualizar `ARCHITECTURE.md`, `DEVELOPMENT.md`, `README.md`, `INDEX.md` e specs.
- [x] Criar ADR de LangChain/Ollama/SSE/persistência.
- [x] Rodar `lint`, `check-types`, testes, e2e e `build` do `api`; portões do `web` já verdes.
- [ ] Commits separados: CRUD, chat backend, chat web, docs.

## Critérios de aceite

Cobrir CA-01..CA-11 da spec 003, além dos CA-01..CA-15 da spec 001.

## Decisões (Q&As da `feature-concept`)

- CRUD + chat no mesmo ciclo, commits separados.
- Chat na aba do detalhe, múltiplas conversas, persistência PostgreSQL.
- SSE, `config.model` com fallback para `OLLAMA_MODEL`.
- LangChain + Ollama como engine de conversação.
- Título automático, exclusão de conversa, Markdown seguro.
- Falha/stop persiste resposta parcial como `FAILED`.
- Chat apenas para agente ativo com configuração ativa.

## Riscos

- Ollama local é dependência de execução real; e2e usa adapter fake.
- Contexto limitado às últimas 40 mensagens completas.
- Histórico sem paginação nesta entrega.
- Lock de stream em memória (uma instância).
- Prisma Client dentro de `src` precisa ser ignorado e regenerado no build/test.
- SSE precisa passar pelo proxy do Vite sem buffer.
- Remover referências à engine anterior em docs/specs.
