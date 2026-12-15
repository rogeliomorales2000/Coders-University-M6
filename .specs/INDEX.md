# INDEX — Roadmap de specs

Ordem de execução das specs do repositório. Atualize o status ao concluir cada iteração.

| #   | Spec                                                                                       | Tipo    | Depende de      | Status    | Resumo                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------ | ------- | --------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001 | [`agents-crud.md`](./agents-crud.md)                                                       | CRUD    | —               | concluída | CRUD interno de agentes + configurações versionadas em PostgreSQL/Prisma.                                                                                                   |
| 002 | [`web-agents-console.md`](./web-agents-console.md)                                         | feature | 001             | concluída | Console web (Agents Studio) em React + Vite, dark e responsivo, com contrato + MSW.                                                                                         |
| 003 | [`003-agent-chat.md`](./003-agent-chat.md)                                                 | feature | 001             | concluída | Chat do agente na aba de detalhe, SSE, histórico PostgreSQL e LangChain + Ollama.                                                                                           |
| 004 | [`004-web-search-google-scrape.md`](./004-web-search-google-scrape.md)                     | feature | 001/003         | rascunho  | Busca web via scraping do Google (query) como tool do backend; frontend pode renderizar resultados.                                                                         |
| 005 | [`005-os-command-execution-with-approval.md`](./005-os-command-execution-with-approval.md) | feature | 001/003         | rascunho  | Execução de comandos no SO pelo agente com aprovação obrigatória do usuário a cada comando (auditoria, timeout, limites).                                                   |
| 006 | [`mcp-servers-config.md`](./mcp-servers-config.md)                                         | feature | 001             | concluída | Config e teste de servidores MCP remotos (HTTP/SSE), credenciais cifradas e mascaradas.                                                                                     |
| 007 | [`007-agent-to-agent-orchestration-mcp.md`](./007-agent-to-agent-orchestration-mcp.md)     | feature | 001/003/006     | aprovada  | Conversas multi-turn entre agentes disparadas pelo usuário, orquestração de MCP e obrigações com aprovação no chat; execução de SO direcionada ao cliente do usuário (MVP). |
| 008 | [`agent-memory-and-guardrails.md`](./agent-memory-and-guardrails.md)                       | feature | 001/003         | aprovada  | Guardrails simples por instruções, memória soft (conversa atual) e memória hard (resumos persistidos) para especialização de agentes com tools/MCPs.                        |
| 009 | [`rag-ingestion-local-vectorstore.md`](./rag-ingestion-local-vectorstore.md)               | feature | 001/003         | aprovada  | Ingestão (texto/arquivos) via API e página /rag, vetor store local em Docker (Qdrant), chunking+embeddings e retrieval automático no chat (escopo global).                  |
| 010 | [`agent-harness-cache.md`](./agent-harness-cache.md)                                       | feature | 001/003/009     | aprovada  | Camada de cache (Redis+Postgres) para retrieval RAG no chat/harness (MVP).                                                                                                  |
| 011 | [`agent-require-approval-mode.md`](./agent-require-approval-mode.md)                       | feature | 001/003/005/006 | concluída | Toggle “exigir aprovação antes de executar ações” no agente (todas conversas): aprovar antes de OS, MCP tools e tools internas; considerar execuções agendadas.             |
| 012 | [`chat-global-auto-route.md`](./chat-global-auto-route.md)                                 | feature | 001/003         | concluída | Chat global em `/chat` sem header/footer, roteamento automático de agente via Vercel AI SDK (Ollama OpenAI-compatible) e streaming SSE pelo pipeline atual.                 |

> **012 concluída (2026-12-10):** chat global em `/chat` fora do `AppShell`, com item **Chat** no menu, roteamento via Vercel AI SDK no backend (Ollama OpenAI-compatible), fallback determinístico, thread em memória por agente e streaming SSE pelo pipeline LangChain existente. Ver [`.plans/chat-global-auto-route-plan.md`](../.plans/chat-global-auto-route-plan.md) e [`adrs/0009-chat-global-ai-sdk-router.md`](../adrs/0009-chat-global-ai-sdk-router.md).

> **011 concluída (2026-11-30):** toggle `requireApproval` na config ativa, tabela genérica `agent_action_approval_requests` para MCP/tools internas/delegação, gating no chat e UI de aprovações pendentes. Ver [`.plans/agent-require-approval-mode-plan.md`](../.plans/agent-require-approval-mode-plan.md) e [`adrs/0006-agent-action-approvals.md`](../adrs/0006-agent-action-approvals.md).

> **004 concluída (2026-11-25):** CRUD de servidores MCP e teste de conexão com `tools/list` implementados no backend e no console web. Credenciais cifradas com AES-256-GCM e mascaradas na API. Ver [`.plans/mcp-servers-config-plan.md`](../.plans/mcp-servers-config-plan.md) e [`adrs/0004-mcp-client-config.md`](../adrs/0004-mcp-client-config.md).

> **001, 002 e 003 concluídas (2026-11-17):** CRUD e chat estão implementados no backend e no console web. A integração de execução é **LangChain + Ollama**. Ver [`.plans/agents-crud-plan.md`](../.plans/agents-crud-plan.md), [`.plans/agent-chat-plan.md`](../.plans/agent-chat-plan.md) e [`adrs/0003-langchain-ollama-chat-sse.md`](../adrs/0003-langchain-ollama-chat-sse.md).

## Próximas specs previstas (não criadas)

- Exposição da API como servidor MCP para clientes de IA externos (tools de consulta e execução de agentes).
- Execução manual/scheduled de agentes (endpoint interno + engine de execução e cron real).
- Agendamento cron dos agentes (`@nestjs/schedule` ou equivalente).
- Ferramentas/function calling e RAG no chat.
- Paginação/renomeação/regeneração de mensagens e retomada de stream.
- Lock distribuído de streaming para múltiplas instâncias.

## Legenda de status

`rascunho` → `em-refino` → `aprovada` → `implementando` → `concluída`.
