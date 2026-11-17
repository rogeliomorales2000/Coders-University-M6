# ADR 0003 — Chat com LangChain + Ollama, SSE e histórico em PostgreSQL

- **Status:** aceito
- **Data:** 2026-11-17
- **Spec:** [`.specs/003-agent-chat.md`](../.specs/003-agent-chat.md)

## Contexto

A spec 001 entregou o CRUD de agentes e configurações versionadas, mas o produto ainda não permitia conversar com um agente. O requisito atual é **LangChain + Ollama**, com respostas em streaming e histórico persistido. Também era necessário manter o console web funcionando em modo mock e cobrir o contrato com testes sem depender de um modelo local.

## Decisão

1. Usar **LangChain** (`@langchain/core` + `@langchain/ollama`) como engine de conversação, com `ChatOllama` como adapter concreto.
2. Manter a aplicação isolada do provider pela porta **`ChatModelPort`** (`listModels()` e `stream()`). O adapter fake dos testes e uma futura troca de provider não alteram os use-cases.
3. Resolver o modelo nesta ordem: `config.model` da configuração ativa, se disponível em `GET /api/tags`; caso contrário, `OLLAMA_MODEL`; se nenhum existir, responder `503` antes de abrir o stream. A lista de modelos tem cache em memória de 30s.
4. Persistir `conversations` e `messages` no PostgreSQL. A mensagem do usuário é gravada antes do stream; a do assistente é gravada ao final como `COMPLETE` ou, em erro/stop, como `FAILED` com o conteúdo parcial e `error_message`.
5. Expor o envio de mensagem como **SSE** em `POST /agents/:agentId/conversations/:conversationId/messages`, usando `@Sse(..., { method: RequestMethod.POST })` e `@SseSignal()`. Os eventos são `start`, `delta`, `done` e `error`.
6. Usar o histórico completo da conversa na UI, mas limitar o contexto enviado ao modelo às **últimas 40 mensagens completas**, precedidas por `SystemMessage(instructions)`.
7. Controlar concorrência com um **registry em memória**: uma geração ativa por conversa por instância; chamadas concorrentes recebem `409`. O registry não é um lock distribuído.
8. Persistir o título automático a partir da primeira mensagem quando a conversa foi criada sem título.
9. Renderizar Markdown no cliente com `react-markdown` + `remark-gfm` e `skipHtml`, sem HTML cru. O chat é interno e sem autenticação nesta entrega.
10. Testar o backend com um adapter fake; a validação com Ollama real é manual e depende do serviço local.

## Consequências

- **Positivas:** o chat não acopla os use-cases ao LangChain; o contrato SSE é testável; falhas e stops deixam resposta parcial auditável; o frontend funciona em mock e em modo real; a troca de modelo por configuração fica explícita.
- **Negativas:** o lock de stream é local à instância; não há retomada após reload nem paginação de mensagens; o primeiro carregamento de um modelo Ollama em CPU pode ser lento e exige timeout maior.
- **Riscos:** SSE pode ser bufferizado por proxies; o adapter depende da disponibilidade do Ollama; mensagens muito longas aumentam o payload do histórico (contexto do modelo é limitado, mas a UI carrega tudo).
- **Mitigação:** documentar `OLLAMA_REQUEST_TIMEOUT_MS` e o fluxo de QA manual; manter testes e2e com adapter fake; evoluir para lock distribuído, paginação e retomada em iterações futuras.

## Alternativas consideradas

- **Chamada HTTP direta ao Ollama:** reduziria dependências, mas perderia a abstração de mensagens e opções do LangChain.
- **WebSocket:** permitiria bidirecionalidade, mas SSE atende ao fluxo unidirecional de geração e é mais simples de operar com HTTP.
- **Sem persistência do parcial:** mais simples, porém perderia o conteúdo já exibido ao usuário em caso de erro/stop.

## Referências

- [`apps/api/src/chat/chat.module.ts`](../apps/api/src/chat/chat.module.ts) — composição do módulo e adapter.
- [`apps/api/src/chat/application/use-cases/chat.use-cases.ts`](../apps/api/src/chat/application/use-cases/chat.use-cases.ts) — regras de stream e persistência.
- [`apps/api/src/chat/infrastructure/langchain-ollama-chat.model.ts`](../apps/api/src/chat/infrastructure/langchain-ollama-chat.model.ts) — adapter LangChain.
- [`apps/web/src/features/chat`](../apps/web/src/features/chat) — cliente, hooks e componentes da aba Chat.
- [`.docs/ARCHITECTURE.md`](../.docs/ARCHITECTURE.md) e [`.docs/DEVELOPMENT.md`](../.docs/DEVELOPMENT.md) — estado implementado e comandos.
