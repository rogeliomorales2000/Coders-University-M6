# Plano — Chat global com roteamento automático de agente

- **Spec:** [`.specs/chat-global-auto-route.md`](../.specs/chat-global-auto-route.md)
- **Status:** concluído
- **Data:** 2026-12-10

## 1. Problema

O chat atual exige que o usuário escolha previamente um agente em `/agents/:id?tab=chat`. Não existe um canal único em `/chat` que receba um prompt livre, escolha o especialista adequado por IA, execute o agente e devolva a resposta em streaming.

A spec 012 define esse canal. Já existe um início não versionado de `POST /chat/route`, mas o roteamento usa o `ChatModelPort` do LangChain, a página web está corrompida (bytes NUL), a sidebar não tem o item **Chat**, não há MSW/testes do novo contrato e a ADR 0008 registra a decisão de não usar Vercel AI SDK.

## 2. Abordagem

- **Roteamento no backend**, com o Vercel AI SDK usado **apenas** para classificar o agente.
- **Execução/streaming preservados**: o frontend continua consumindo `POST /agents/:agentId/conversations/:conversationId/messages` via SSE e o backend continua usando `StreamChatMessageUseCase` + LangChain/Ollama.
- **Porta de domínio** `AgentClassifierPort` isola o AI SDK do caso de uso; o adapter `AiSdkAgentClassifier` usa `@ai-sdk/openai-compatible` apontando para `${OLLAMA_BASE_URL}/v1`.
- **Frontend full-screen** em `/chat`, fora do `AppShell`, com thread em memória por agente, composer fixo, botão `+`, enviar e parar.
- **Fallback determinístico**: agente atual elegível → primeiro elegível em ordem estável; um único elegível nem chama o modelo.

## 3. Passos de implementação

### Backend (`apps/api`)

1. Criar `chat/domain/agent-classifier.ts` com `AgentClassifierPort`, entrada (prompt, agentes elegíveis resumidos, agente atual e histórico) e saída (`agentId` nulo ou válido + `reason`).
2. Criar `chat/infrastructure/ai-sdk-agent-classifier.ts`:
   - `createOpenAICompatible` com `baseURL` normalizada para `/v1`, `apiKey` de `OLLAMA_API_KEY` ou `ollama`, modelo `CHAT_ROUTE_MODEL` ou `OLLAMA_MODEL`;
   - `generateText` com `Output.object` (schema Zod) e fallback para `generateText` + parser JSON;
   - `temperature = 0`, `maxOutputTokens = 200`, timeout total de `CHAT_ROUTE_TIMEOUT_MS` (padrão `10000`);
   - nenhum log de prompt/histórico.
3. Evoluir `RouteChatAgentUseCase`:
   - carregar todos os agentes `ACTIVE` com paginação (`pageSize = 100`) e confirmar `activeConfig` pelo registro completo;
   - ordenar por `name` (pt-BR, base) e `id`;
   - resolver `currentAgentId` apenas se elegível;
   - short-circuit com `SINGLE_ELIGIBLE`;
   - chamar o classificador com resumo de instruções (até 300 caracteres), histórico de até 8 mensagens truncadas em 1.500 caracteres e prompt truncado em 2.000;
   - validar o id devolvido; em falha/nulo usar `CURRENT_AGENT` ou `FALLBACK`;
   - retornar `{ agentId, agentName, reason, selectedBy }` e logar apenas estratégia, id e duração em `debug`.
4. Atualizar `route-chat.schema.ts` para `prompt`, `currentAgentId` (UUID opcional) e `history` (máx. 8, `USER|ASSISTANT`, conteúdo 1–2.000), com `.strict()`.
5. Registrar `AGENT_CLASSIFIER_PORT` e o adapter no `ChatModule`; injetar no use case.
6. Documentar `CHAT_ROUTE_MODEL` e `CHAT_ROUTE_TIMEOUT_MS` no `apps/api/.env.example`.
7. Testes:
   - unitário do use case com repositório/classificador fakes: sem elegíveis, único elegível, escolha válida, id inválido, nulo com/sem agente atual, erro do classificador, ordem estável e truncamentos;
   - unitário do adapter com `ai` e `@ai-sdk/openai-compatible` mockados: saída estruturada, fallback de texto, configuração de modelo/base URL e timeout;
   - e2e de `POST /chat/route` com classificador fake, incluindo `200`, `400` e `404` (quando o harness de banco estiver disponível).

### Frontend (`apps/web`)

1. Atualizar `features/chat-global/api/chat-route.api.ts` com request/response tipados (`selectedBy`, `agentName`).
2. Recriar `features/chat-global/ui/chat-global-page.tsx` e componentes auxiliares:
   - `ChatThread` com estado vazio, histórico, Markdown seguro, nome do agente, indicador de roteamento/streaming, auto-scroll e `role="log"`;
   - `ChatComposer` com `textarea` (Enter envia, Shift+Enter quebra), contador de 20.000, `+` (nova conversa), enviar e parar.
3. Estado em memória: `messages`, `currentAgent`, `conversationsByAgent`, `isRouting`, `isStreaming`, `AbortController`; abortar no unmount e no stop.
4. Fluxo de envio: `POST /chat/route` → criar/reutilizar conversa → SSE existente → consolidar `delta`/`done`/`error`; `404` mostra CTA **Ir para agentes**.
5. Adicionar **Chat** como primeiro item da sidebar (`components/app-shell/sidebar.tsx`), com `MessageSquare`/equivalente e estado ativo; o `MobileNav` herda o link.
6. Cobrir `POST /api/chat/route` no MSW, com agente ativo determinístico, `agentName` e `404` sem elegíveis.
7. Testes:
   - API do roteamento (sucesso/404);
   - página (vazio, voltar, envio feliz, nome do agente, `404` com CTA, nova conversa, Enter/Shift+Enter, limite, troca de agente cria nova conversa, erro/stop quando viável);
   - link **Chat** ativo na sidebar.
8. Adicionar smoke Playwright `/chat` (desktop + mobile, modo mock).

### Documentação e decisões

1. Criar `adrs/0009-chat-global-ai-sdk-router.md` e marcar a ADR 0008 como parcialmente substituída.
2. Atualizar `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md` com o novo fluxo e variáveis.
3. Atualizar `.specs/chat-global-auto-route.md` para `concluída` e `.specs/INDEX.md` (012).
4. Rodar os portões de `.docs/QA.md` e registrar passos manuais.

## 4. Critérios de aceite

Os critérios são os da spec (§11), com verificação mínima:

- `/chat` abre fora do `AppShell`, com um único botão de voltar para `/agents`.
- Item **Chat** aparece na sidebar desktop e no menu mobile.
- Prompt livre roteia para agente elegível, cria/reutiliza conversa e renderiza SSE.
- Nome do agente aparece em cada resposta.
- Continuação prefere o agente atual; troca válida abre nova conversa.
- `+` limpa a thread; Parar aborta e preserva parcial; 20.000 caracteres respeitados.
- Sem elegíveis → `404` + CTA; classificador indisponível → fallback determinístico.
- MSW cobre o contrato e o fluxo completo funciona em modo mock.
- Lint, types, format, testes e build passam.

## 5. Q&As da entrevista

As decisões completas estão na spec (§14). Resumo:

1. “JEV” = Vercel AI SDK.
2. AI SDK somente no roteamento; execução/streaming continua em LangChain + SSE.
3. Provider: Ollama via API OpenAI-compatible.
4. `/chat` full-screen fora do `AppShell`; **Chat** na sidebar desktop/mobile.
5. Thread apenas em memória, por agente; reload perde a thread.
6. `+` = nova conversa; não exclui conversas no backend.
7. Nome do agente no cabeçalho de cada resposta.
8. Fallback: agente atual elegível; senão primeiro elegível em ordem estável.
9. Roteamento com contexto: últimas 8 mensagens + agente atual.
10. Botão Parar incluído; **Chat** como primeiro item do menu.

## 6. Riscos e mitigação

- **Saída estruturada do Ollama**: pode não suportar JSON Schema → fallback para texto + parser; timeout curto; fallback determinístico.
- **Latência**: uma classificação por mensagem → contexto truncado, `maxOutputTokens` baixo, short-circuit para um agente e preferência pelo atual.
- **Página/plano corrompidos**: recriados integralmente; não reaproveitar bytes NUL.
- **Dependências novas**: `ai` e `@ai-sdk/openai-compatible` fixados nas versões instaladas; builds/testes validam.
- **Auth/e2e**: a rota segue o guard global; o e2e usa sessão/cookie quando o harness permitir.

## 7. Validação executada

- `apps/api`: `bun run check-types` — passou.
- `apps/api`: testes focados do roteamento (`route-chat-agent.use-case.spec.ts` + `ai-sdk-agent-classifier.spec.ts`) — 12 passaram.
- `apps/web`: `bun run check-types` — passou.
- `apps/web`: `bun run test` — toda a suíte passou, incluindo 8 testes de `ChatGlobalPage` e 4 do contrato de roteamento.
- `apps/web`: `bun run test:e2e -- e2e/chat-global.spec.ts` — 4 cenários passaram (desktop + mobile), cobrindo menu, roteamento, resposta, **+** e voltar para agentes.
- **Ressalva de ambiente:** o `apps/api test:e2e` não pôde validar os novos cenários de `POST /chat/route` porque o banco `agents_test` local está com migrações antigas e a migração `20260306000000_add_api_keys` referencia `users` antes da migração `20261201205137_add_users` (ordem preexistente no repositório). O harness e2e foi ajustado com `WsAdapter` e `MCP_ENCRYPTION_KEY`, mas a correção da ordem das migrações ficou fora desta entrega.
