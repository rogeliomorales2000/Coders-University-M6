# INDEX — Roadmap de specs

Ordem de execução das specs do repositório. Atualize o status ao concluir cada iteração.

| #   | Spec                                               | Tipo    | Depende de | Status    | Resumo                                                                              |
| --- | -------------------------------------------------- | ------- | ---------- | --------- | ----------------------------------------------------------------------------------- |
| 001 | [`agents-crud.md`](./agents-crud.md)               | CRUD    | —          | concluída | CRUD interno de agentes + configurações versionadas em PostgreSQL/Prisma.           |
| 002 | [`web-agents-console.md`](./web-agents-console.md) | feature | 001        | concluída | Console web (Agents Studio) em React + Vite, dark e responsivo, com contrato + MSW. |
| 003 | [`003-agent-chat.md`](./003-agent-chat.md)         | feature | 001        | concluída | Chat do agente na aba de detalhe, SSE, histórico PostgreSQL e LangChain + Ollama.   |

> **001, 002 e 003 concluídas (2026-11-17):** CRUD e chat estão implementados no backend e no console web. A integração de execução é **LangChain + Ollama**. Ver [`.plans/agents-crud-plan.md`](../.plans/agents-crud-plan.md), [`.plans/agent-chat-plan.md`](../.plans/agent-chat-plan.md) e [`adrs/0003-langchain-ollama-chat-sse.md`](../adrs/0003-langchain-ollama-chat-sse.md).

## Próximas specs previstas (não criadas)

- Execução manual/scheduled de agentes (endpoint interno + engine de execução e cron real).
- Agendamento cron dos agentes (`@nestjs/schedule` ou equivalente).
- Ferramentas/function calling e RAG no chat.
- Paginação/renomeação/regeneração de mensagens e retomada de stream.
- Lock distribuído de streaming para múltiplas instâncias.

## Legenda de status

`rascunho` → `em-refino` → `aprovada` → `implementando` → `concluída`.
