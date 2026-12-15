# ADR 0009: Roteamento do chat global com Vercel AI SDK no backend

- **Status:** aceito
- **Data:** 2026-12-10
- **Spec:** [`.specs/chat-global-auto-route.md`](../.specs/chat-global-auto-route.md)
- **Substitui parcialmente:** [ADR 0008](./0008-chat-global-agent-routing-llm-fallback.md)

## Contexto

A ADR 0008 definiu a primeira versão do roteamento do chat global, mas concluiu que o Vercel AI SDK **não** seria adotado nesta entrega. A spec 012 foi refinada depois da entrevista de requisitos e passou a exigir o AI SDK no backend para classificar o prompt e escolher o agente.

O chat por agente já possui um pipeline maduro em LangChain + Ollama, com guardrails, memória, RAG, tools, aprovações, telemetria e streaming SSE. O roteamento é uma etapa anterior e independente: ele só precisa escolher um agente elegível. Substituir o pipeline de execução seria um risco desnecessário.

Também era necessário resolver a continuidade da conversa no `/chat`, onde o usuário não escolhe o agente manualmente e pode trocar de especialista no meio da thread.

## Decisão

1. **AI SDK somente no roteamento.** Usar `ai` e `@ai-sdk/openai-compatible` em `apps/api` para classificar o prompt. O engine de conversação continua sendo `LangChainOllamaChatModel`, e o transporte continua sendo SSE.
2. **Provider Ollama compatível com OpenAI.** O adapter aponta para `${OLLAMA_BASE_URL}/v1`, com `OLLAMA_API_KEY` ou valor local quando o serviço não exige chave. O modelo é `CHAT_ROUTE_MODEL`, com fallback para `OLLAMA_MODEL`, e o timeout é `CHAT_ROUTE_TIMEOUT_MS` (padrão `10000`).
3. **Porta de domínio.** `RouteChatAgentUseCase` depende de `AgentClassifierPort`, não do AI SDK. O adapter `AiSdkAgentClassifier` usa `generateText` com `Output.object` e um parser JSON textual como fallback, isolando detalhes de versão/provider.
4. **Contrato ampliado.** `POST /chat/route` recebe `{ prompt, currentAgentId?, history? }` e retorna `{ agentId, agentName, reason, selectedBy }`. `selectedBy` indica `LLM`, `SINGLE_ELIGIBLE`, `CURRENT_AGENT` ou `FALLBACK`.
5. **Continuidade e contexto.** A thread envia as últimas 8 mensagens, cada uma truncada em 1.500 caracteres, além do agente atual. O roteador prefere manter o agente atual elegível quando a classificação é nula, inválida ou falha. Uma troca válida de agente abre uma nova conversa no backend; o contexto não atravessa agentes.
6. **Fallback determinístico.** Com um único agente elegível, não há chamada ao modelo. Sem agente atual elegível e sem decisão do classificador, usa-se o primeiro agente elegível por `name` (`pt-BR`, base) e, em empate, por `id`. Sem elegíveis, retorna-se `404` via `NoEligibleAgentError`.
7. **Thread local no web.** `/chat` fica fora do `AppShell`, mantém mensagens e o mapa `agentId → conversationId` apenas em memória e perde a thread ao recarregar. O backend continua persistindo as conversas individuais normalmente.
8. **Observabilidade sem conteúdo sensível.** O backend registra em debug a estratégia, o `agentId` e a duração do roteamento, sem logar prompt ou histórico.

## Consequências

- **Positivas:** o roteamento ganha uma API estruturada e testável sem acoplar o use-case ao SDK; o pipeline existente de chat permanece intacto; o fallback garante resposta mesmo com o classificador indisponível; a troca de agente fica explícita no estado da thread.
- **Negativas:** há uma chamada extra ao modelo por mensagem; a saída estruturada depende do suporte do modelo/Ollama; o custo e a latência do roteamento entram no caminho crítico.
- **Mitigação:** timeout curto, `temperature = 0`, limite de tokens, histórico truncado, short-circuit para um único agente e fallback determinístico.
- **Limites aceitos:** não há cache de roteamento, persistência da thread global, retomada após reload nem lock distribuído. As conversas criadas pelo `/chat` aparecem no detalhe do agente correspondente.

## Relação com a ADR 0008

Esta ADR substitui parcialmente a ADR 0008:

- o endpoint, a elegibilidade, o fallback e a thread em memória permanecem válidos;
- a decisão de **não** adotar Vercel AI SDK é substituída pela adoção **exclusiva no roteamento**;
- o contrato `{ agentId, reason? }` evolui para incluir `agentName`, `currentAgentId`, `history` e `selectedBy`.

## Alternativas consideradas

- **Manter o classificador via LangChain/Ollama** (ADR 0008): funcionaria, mas perderia a saída estruturada e o isolamento de provider que motivaram a nova decisão.
- **Usar AI SDK também na execução/streaming:** descartado por duplicar ou substituir um pipeline já coberto por guardrails, memória, RAG, tools, aprovações e testes.
- **Roteamento no frontend:** descartado por expor metadados/instruções e por manter chamadas de LLM fora do backend.
- **Somente regras/palavras-chave:** mais barato, porém menos flexível; pode ser adicionado como camada futura antes do classificador.

## Referências

- [`apps/api/src/chat/domain/agent-classifier.ts`](../apps/api/src/chat/domain/agent-classifier.ts) — porta de classificação.
- [`apps/api/src/chat/infrastructure/ai-sdk-agent-classifier.ts`](../apps/api/src/chat/infrastructure/ai-sdk-agent-classifier.ts) — adapter AI SDK/Ollama.
- [`apps/api/src/chat/application/use-cases/route-chat-agent.use-case.ts`](../apps/api/src/chat/application/use-cases/route-chat-agent.use-case.ts) — regras de seleção e fallback.
- [`apps/web/src/features/chat-global`](../apps/web/src/features/chat-global) — página, thread e composer do chat global.
- [`adrs/0003-langchain-ollama-chat-sse.md`](./0003-langchain-ollama-chat-sse.md) — engine de chat mantido.
