---
title: Chat global com roteamento automático de agente
status: concluída
created: 2026-12-10
updated: 2026-12-10
owner: solicitante (chat)
type: feature
---

# Chat global com roteamento automático de agente

> **Nota (2026-12-10):** esta spec substitui o arquivo homônimo anterior, que estava corrompido (todo o conteúdo em bytes NUL). As decisões abaixo refletem a entrevista de requisitos desta data e alteram parcialmente a ADR 0008 (ver §13).
>
> **Status (2026-12-10):** implementada. O roteamento usa Vercel AI SDK apenas no backend, o engine LangChain + SSE foi preservado e a decisão arquitetural está registrada na [ADR 0009](../adrs/0009-chat-global-ai-sdk-router.md).

## 1. Contexto e problema

Hoje o chat só existe **dentro do detalhe de um agente** (`/agents/:id?tab=chat`): o operador precisa saber de antemão qual agente deve responder. Não existe uma entrada única para o usuário escrever livremente e deixar o sistema escolher o especialista adequado.

O produto é uma plataforma de agentes customizados que devem ser **criados, executados, atualizados e verificados** (`.docs/BUSNIESS.md`). A execução já existe no backend: `apps/api` expõe conversas e streaming SSE por agente (`apps/api/src/chat`), com LangChain + Ollama, guardrails, memória, RAG, tools, aprovações e telemetria. O `apps/web` consome esse fluxo em `features/chat` (`streamAgentMessage`, histórico e renderização Markdown).

Já existe um início de implementação **não versionado** do roteamento:

- `POST /chat/route` em `apps/api/src/chat/interface/http/route-chat.controller.ts`, retornando hoje `{ agentId, reason? }`.
- `RouteChatAgentUseCase` em `apps/api/src/chat/application/use-cases/route-chat-agent.use-case.ts`, que classifica via `ChatModelPort` (LangChain/Ollama).
- Rota `/chat` registrada fora do `AppShell` em `apps/web/src/app/router.tsx`.
- `apps/web/src/features/chat-global/ui/chat-global-page.tsx` **corrompido** (bytes NUL) e precisa ser recriado.
- `adrs/0008-chat-global-agent-routing-llm-fallback.md`, que registrava a decisão de **não** adotar Vercel AI SDK nesta entrega.

Esta spec mantém a rota e evolui o roteamento para o **Vercel AI SDK** no backend, sem trocar o engine de execução/streaming do chat (LangChain + SSE).

## 2. Objetivo

Entregar uma interface de chat global em `/chat`, limpa e sem header/footer, onde o usuário envia um prompt, o backend decide por IA qual agente elegível deve responder, executa o agente e devolve a resposta em **streaming**, identificando o agente escolhido em cada resposta. A navegação para `/chat` deve existir no menu da aplicação e o retorno para `/agents` deve ser possível por um único botão no topo esquerdo.

## 3. Escopo

### 3.1 Inclui

- Rota web `/chat` **fora** do `AppShell`, em tela cheia, sem header/footer próprios.
- Botão único de voltar no topo esquerdo, levando para `/agents`.
- Item **Chat** no menu lateral desktop e no menu mobile (a navegação atual do app é sidebar + sheet, não um header global).
- Corpo de chat com histórico da thread atual, estados de vazio/carregando/erro e auto-scroll.
- Composer fixo no rodapé da página com `textarea`, botão **+** (nova conversa), botão de enviar e botão de parar durante o stream.
- Roteamento automático por mensagem via `POST /chat/route`, usando **Vercel AI SDK** no backend e provider **Ollama via API OpenAI-compatible**.
- Reuso dos endpoints existentes de conversa e do streaming SSE por agente.
- Conversa criada/reutilizada por agente durante a sessão; troca de agente abre nova conversa no backend.
- Identificação do agente escolhido no cabeçalho de cada resposta do assistente.
- Fallback determinístico quando o classificador falhar ou não decidir.
- Handlers MSW para o novo contrato de roteamento no modo mock.
- Testes unitários/e2e do backend, testes de UI do web e smoke Playwright do fluxo.
- Atualização de docs, plano e ADR (nova ADR substituindo o ponto “sem AI SDK” da ADR 0008).

### 3.2 Não inclui

- Substituir o engine de chat por agente (LangChain/Ollama) pelo AI SDK.
- Trocar o transporte SSE por streaming nativo do AI SDK.
- Persistir/restaurar a thread global ao recarregar a página.
- Sidebar de conversas, paginação, renomeação, exclusão ou regeneração de mensagens no `/chat`.
- Anexos, imagens, áudio, upload de arquivos ou botão `+` como anexo.
- Escolha manual de agente na interface (o usuário pode ir para `/agents` pelo CTA de erro).
- Multiusuário, compartilhamento de threads, organizações ou permissões novas.
- Cache de roteamento, métricas de custo do classificador ou histórico de decisões do roteador.
- Alterações de schema Prisma ou migrações.
- Retomada de stream após reload ou lock distribuído de streaming.

## 4. Personas e fluxos principais

**Persona:** operador/usuário autenticado do console que quer conversar sem escolher manualmente um agente.

### Fluxo principal — conversar no chat global

1. O usuário acessa **Chat** no menu lateral (desktop) ou no menu mobile.
2. A página `/chat` abre em tela cheia com o botão **Voltar** no topo esquerdo e o composer no rodapé.
3. O usuário digita um prompt e envia (Enter ou botão de enviar).
4. O frontend chama `POST /chat/route` com prompt, últimas mensagens da thread e o agente atual (se houver).
5. O backend lista agentes elegíveis, classifica via AI SDK, valida a escolha e responde `{ agentId, agentName, reason, selectedBy }`.
6. O frontend reutiliza a conversa daquele agente na sessão ou cria uma nova via `POST /agents/:agentId/conversations`.
7. O frontend mostra a mensagem do usuário e um placeholder do assistente já com o nome do agente.
8. O frontend chama o endpoint SSE existente `POST /agents/:agentId/conversations/:conversationId/messages` e renderiza `delta` a `delta`.
9. Ao receber `done`, o texto final é consolidado; em `error`/stop, o conteúdo parcial e o aviso são exibidos.
10. O usuário pode clicar em **+** para iniciar uma nova thread local ou voltar para `/agents`.

### Fluxos alternativos

- **Nenhum agente elegível:** `POST /chat/route` responde `404`; a página mostra “Nenhum agente disponível para atendimento no momento.” com CTA **Ir para agentes** (`/agents`).
- **Classificador falha, expira ou devolve JSON inválido:** se houver agente atual elegível, mantém o agente atual; senão usa o primeiro elegível em ordem estável. A resposta ainda é executada e streamada.
- **Agente atual deixou de ser elegível:** o roteador não o mantém; escolhe outro elegível ou cai no fallback.
- **Troca de agente:** a thread visual continua no mesmo scroll, mas o backend recebe uma nova conversa para o novo agente; o nome do novo agente aparece nas respostas seguintes.
- **Stream falha:** mensagem de erro inline no chat, sem header/footer; o composer volta a ficar habilitado.
- **Usuário clica em parar:** aborta a requisição; o backend persiste a resposta parcial como `FAILED` conforme o fluxo existente.
- **Sessão expirada:** `401` do backend redireciona para `/login` pelo comportamento atual de `api-client`.
- **Reload da página:** a thread global é perdida (decisão desta entrega); o usuário começa uma nova thread.

## 5. Requisitos funcionais

- **RF-01** — Exibir `/chat` em tela cheia fora do `AppShell`, sem header, footer ou sidebar visíveis dentro da página.
- **RF-02** — Exibir um único controle no topo esquerdo (ícone de voltar + rótulo acessível “Voltar”) que navega para `/agents`.
- **RF-03** — Adicionar o item **Chat** à navegação lateral e ao menu mobile, com ícone e estado ativo quando a rota for `/chat`.
- **RF-04** — Renderizar o histórico da thread atual em ordem cronológica, com mensagens do usuário à direita e do assistente à esquerda, usando Markdown seguro para o assistente.
- **RF-05** — Exibir o nome do agente escolhido no cabeçalho de cada mensagem do assistente.
- **RF-06** — Composer no rodapé com `textarea`, botão **+**, botão de enviar e botão de parar durante o streaming.
- **RF-07** — Enviar com Enter; Shift+Enter quebra linha; limitar a 20.000 caracteres com contador ou bloqueio equivalente.
- **RF-08** — Chamar `POST /chat/route` a cada mensagem, enviando o prompt atual, o agente atual (quando houver) e as últimas mensagens da thread.
- **RF-09** — Criar uma conversa automaticamente quando o agente roteado ainda não tiver conversa na sessão; reutilizar a conversa existente quando o mesmo agente for escolhido novamente.
- **RF-10** — Executar a mensagem pelo endpoint SSE existente e atualizar o texto incrementalmente (`start`, `delta`, `done`, `error`).
- **RF-11** — Bloquear envio concorrente enquanto houver roteamento ou stream em andamento; permitir parar o stream.
- **RF-12** — O botão **+** limpa a thread local e reinicia a conversa; fica desabilitado durante roteamento/streaming.
- **RF-13** — Exibir estado vazio inicial, indicador de “Escolhendo agente…” durante o roteamento e indicador de geração durante o stream.
- **RF-14** — Exibir erros de roteamento, de conversa e de stream de forma inline, com CTA para `/agents` no caso de ausência de agentes elegíveis.
- **RF-15** — Fazer auto-scroll para a última mensagem enquanto o stream cresce.
- **RF-16** — Abortar a requisição em andamento ao desmontar a página ou ao iniciar uma nova conversa quando permitido.
- **RF-17** — Cobrir o contrato `POST /chat/route` no MSW, incluindo roteamento determinístico com `agentName` e erro `404` sem agentes elegíveis.

## 6. Regras de negócio

- **RN-01** — Agente elegível para roteamento: `status = ACTIVE` **e** `activeConfig != null`.
- **RN-02** — O prompt do usuário é obrigatório, com `trim`, de 1 a 20.000 caracteres.
- **RN-03** — O contexto enviado ao roteador é limitado às últimas **8** mensagens da thread (excluindo o prompt atual), cada uma truncada em 1.500 caracteres; o prompt do classificador é truncado em 2.000 caracteres.
- **RN-04** — O classificador recebe, por agente elegível, `id`, `nome`, `descrição` e um resumo de até 300 caracteres das instruções; o texto completo das instruções não é exposto ao cliente.
- **RN-05** — Saída esperada do classificador: `{ "agentId": "<uuid>" | null, "reason"?: string }`. Qualquer id que não pertença à lista elegível é descartado.
- **RN-06** — Continuidade: se houver agente atual elegível, o roteador deve preferi-lo quando a classificação for nula, inválida, ambígua ou falhar. A troca só ocorre com escolha válida e diferente.
- **RN-07** — Quando não há agente atual elegível e o classificador não decide, usar o **primeiro agente elegível** em ordem estável: `name` ascendente (comparação `pt-BR`, base) e, em empate, `id` ascendente.
- **RN-08** — Quando existe apenas **um** agente elegível, não é necessária chamada ao modelo; ele é retornado diretamente (`selectedBy = SINGLE_ELIGIBLE`).
- **RN-09** — Sem nenhum agente elegível, `POST /chat/route` responde `404` com o erro de domínio existente `NoEligibleAgentError`, sem executar agente algum.
- **RN-10** — Troca de agente durante a thread cria uma **nova conversa** no backend para o novo agente; não misturar contexto entre agentes.
- **RN-11** — A conversa de um agente é reutilizada enquanto ele continuar sendo escolhido e enquanto a página não recarregar; o mapa `agentId → conversationId` fica apenas em memória.
- **RN-12** — **+** não exclui conversas do backend; apenas limpa o estado local da thread. As conversas criadas pelo `/chat` continuam visíveis no chat do agente correspondente.
- **RN-13** — Apenas uma geração por vez na página; o botão de enviar fica desabilitado durante roteamento/streaming.
- **RN-14** — O `/chat` usa o mesmo modelo de autenticação da aplicação (cookie JWT via guard global). `401` mantém o redirecionamento atual para `/login`.
- **RN-15** — Nenhum dado do roteamento (prompt, decisão, motivo) é persistido nesta entrega.
- **RN-16** — A resposta final continua sujeita às regras existentes do chat: só agentes ativos com configuração ativa, persistência de mensagens, guardrails, memória, RAG, tools, aprovações e `redactLikelySecrets`.

## 7. Modelo de dados

Não há alteração de schema nem migração.

### 7.1 Dados existentes reutilizados

- **`agents`**: `id`, `name`, `description`, `instructions`, `status` e `activeConfig` (via `agents_configs`).
- **`conversations`**: criada/reutilizada por agente no fluxo de chat; mesmo modelo da spec 003.
- **`messages`**: histórico persistido pelo engine atual; o `/chat` não cria tabela própria.

### 7.2 Estado local do frontend (memória)

| Campo                  | Tipo                           | Regra                                                                                     |
| ---------------------- | ------------------------------ | ----------------------------------------------------------------------------------------- |
| `messages`             | lista de mensagens da thread   | Inclui usuário e assistente com `agentId`/`agentName` para atribuição. Perdida no reload. |
| `conversationsByAgent` | `Map<agentId, conversationId>` | Reutiliza conversa enquanto o agente for escolhido.                                       |
| `currentAgent`         | `{ id, name } \| null`         | Último agente que respondeu com sucesso na thread.                                        |
| `isRouting`            | booleano                       | Controla indicador e bloqueio do composer.                                                |
| `isStreaming`          | booleano                       | Controla botão Parar e bloqueio do composer.                                              |
| `abortController`      | referência                     | Aborta roteamento/stream no unmount ou stop.                                              |

Nenhum dado do classificador é persistido; a resposta de `POST /chat/route` é transiente.

## 8. Contratos/API

### 8.1 `POST /chat/route` (evoluído)

Autenticação: a mesma das rotas de chat existentes (guard global/cookie). `401` quando não autenticado.

**Request**

```json
{
  "prompt": "Quero um resumo do contrato e um plano de ação.",
  "currentAgentId": "uuid-opcional",
  "history": [
    { "role": "USER", "content": "mensagem anterior" },
    { "role": "ASSISTANT", "content": "resposta anterior" }
  ]
}
```

Validação Zod (`.strict()`):

- `prompt`: string com `trim`, `min(1)`, `max(20000)`.
- `currentAgentId`: UUID opcional; se enviado e não elegível, é ignorado.
- `history`: array opcional, máximo 8 itens; `role` em `USER | ASSISTANT`; `content` com `trim`, `min(1)`, `max(2000)`.

**Response `200`**

```json
{
  "agentId": "uuid",
  "agentName": "Especialista em Contratos",
  "reason": "Melhor correspondência semântica com o pedido.",
  "selectedBy": "LLM"
}
```

- `selectedBy`: `LLM | SINGLE_ELIGIBLE | CURRENT_AGENT | FALLBACK`.
- `reason`: string curta em pt-BR, sem detalhes internos do prompt; pode ser omitida na UI.

**Erros**

| Status | Quando                 | Corpo                                                       |
| ------ | ---------------------- | ----------------------------------------------------------- |
| `400`  | Payload inválido (Zod) | Formato padrão de validação do Nest                         |
| `401`  | Sem sessão válida      | Formato padrão do guard                                     |
| `404`  | Nenhum agente elegível | `NoEligibleAgentError` mapeado pelo `DomainExceptionFilter` |

Falhas do classificador **não** geram erro HTTP: caem no fallback das RN-06/RN-07 e retornam `200`.

### 8.2 Endpoints existentes reutilizados (sem alteração de contrato)

- `POST /agents/:agentId/conversations` — cria a conversa quando necessário.
- `POST /agents/:agentId/conversations/:conversationId/messages` — SSE com `start`, `delta`, `done`, `error`.
- `GET /agents/:agentId/conversations` — não usado pela página, mas as conversas criadas permanecem acessíveis no detalhe do agente.

### 8.3 Contrato de erro da UI

- `404` no roteamento: mensagem amigável + CTA **Ir para agentes**.
- `409`/`503`/`502` no stream ou na criação de conversa: mensagem inline com a mensagem normalizada da API.
- Erro de rede/abort: “Geração interrompida.” ou erro genérico, sem quebrar a thread.

## 9. Arquitetura e organização

### 9.1 Backend (`apps/api`)

- Manter o módulo `chat` nas camadas `interface` / `application` / `domain` / `infrastructure`.
- `RouteChatAgentUseCase` permanece em `application/use-cases` e **não** importa o AI SDK diretamente.
- Criar a porta de domínio/aplicação `AgentClassifierPort` (ex.: `chat/domain/agent-classifier.ts`) com:
  - entrada: prompt, resumo dos agentes elegíveis, agente atual e histórico recente;
  - saída: `{ agentId: string | null; reason?: string }` ou erro tipado.
- Criar a implementação `AiSdkAgentClassifier` em `chat/infrastructure`, usando:
  - pacote `ai` (`generateText` com `Output.object` e schema Zod; fallback para parser JSON textual se o provider não suportar saída estruturada);
  - `@ai-sdk/openai-compatible` apontando para `${OLLAMA_BASE_URL}/v1`;
  - API key `OLLAMA_API_KEY` quando configurada; caso contrário, um valor local aceito pelo Ollama;
  - modelo `CHAT_ROUTE_MODEL` ou `OLLAMA_MODEL` como fallback;
  - `temperature = 0`, `maxTokens = 200`, timeout de `CHAT_ROUTE_TIMEOUT_MS` (padrão `10000`).
- Adicionar `ai` e `@ai-sdk/openai-compatible` às dependências de `apps/api/package.json` e registrar `CHAT_ROUTE_MODEL`/`CHAT_ROUTE_TIMEOUT_MS` em `apps/api/.env.example` (com defaults comentados).
- Registrar a porta e a implementação no `ChatModule` e injetar no `RouteChatAgentUseCase` (via token, seguindo o padrão do módulo).
- O classificador executa no servidor; o cliente nunca recebe instruções completas nem credenciais.
- O engine de execução/streaming continua sendo `LangChainOllamaChatModel` + SSE; **não** substituir `StreamChatMessageUseCase`.
- Erros de domínio novos (se necessários) devem ser mapeados no `DomainExceptionFilter`; `NoEligibleAgentError` já existe e mapeia para `404`.
- Imports relativos ESM terminam em `.js`.

### 9.2 Frontend (`apps/web`)

- `src/routes/chat-route.tsx` permanece como composição de rota lazy.
- `src/features/chat-global/` concentra:
  - `api/chat-route.api.ts` — contrato tipado de `POST /chat/route`;
  - `ui/chat-global-page.tsx` — página completa;
  - componentes auxiliares de mensagem/composer, se necessário.
- Reutilizar de `features/chat`:
  - `streamAgentMessage` e tipos de evento SSE;
  - `createConversation` (e/ou mutation existente);
  - `MarkdownContent` para renderização segura.
- **Não** reutilizar a sidebar de conversas nem o `AgentChatPanel` diretamente: a UX é uma thread única, sem lista de conversas.
- Rota `/chat` fica fora do `AppShell` (sem `Sidebar`/`MobileNav`), conforme o router atual.
- Adicionar o item **Chat** em `components/app-shell/sidebar.tsx`; o `MobileNav` reutiliza a mesma sidebar, então o link aparece no menu mobile automaticamente.
- Layout:
  - `<div className="flex min-h-dvh flex-col bg-background">`;
  - botão **Voltar** posicionado no topo esquerdo (fixo/absoluto), com `aria-label="Voltar para agentes"` e ícone `ArrowLeft`;
  - corpo central com largura máxima de leitura (~`48rem`) e `overflow-y-auto`;
  - composer sticky/fixo no rodapé da página, com borda superior sutil.
- Estado local em `useState`/`useRef`; não é necessário TanStack Query para a thread, mas as mutations existentes podem ser reutilizadas.
- Tokens semânticos do tema (sem cores literais soltas), fontes e espaçamento conforme o design system atual.

### 9.3 Mocks (`apps/web/src/mocks`)

- Adicionar handler `POST /api/chat/route` em `handlers.ts`, retornando um agente ativo determinístico do seed e `agentName`.
- Retornar `404` quando não houver agente elegível no seed.
- O stream continua usando os handlers SSE existentes.

## 10. Requisitos não funcionais

- **Latência:** a chamada de roteamento deve ter timeout de 10 s; um agente único não chama o modelo. O alvo é iniciar o stream em até ~3 s com Ollama local aquecido; acima disso, o fallback garante resposta.
- **Custo/volume:** no máximo uma chamada de classificação por mensagem; `maxTokens` baixo (200) e contexto truncado.
- **Acessibilidade:** foco visível, navegação por teclado, `aria-label` nos botões, `role="log"`/`aria-live="polite"` no histórico, contraste conforme tokens, botão de voltar alcançável por Tab.
- **Responsividade:** layout funcional em mobile (composer acima do safe area), sem overflow horizontal; mensagens com `break-words`.
- **i18n:** textos em pt-BR.
- **Segurança:** rota autenticada pelo guard global; validação Zod; limites de payload; nenhum segredo ou instrução completa exposta ao cliente; logs sem conteúdo do usuário.
- **Observabilidade:** registrar em nível debug `strategy`, `agentId` e duração do roteamento; não logar prompt/histórico.
- **Compatibilidade:** Node.js `>=24`, TypeScript strict, ESM no backend, Bun/Turborepo.
- **Degradação:** falha do Ollama no classificador não impede o chat; o fallback escolhe um agente elegível e o stream segue normalmente.

## 11. Critérios de aceite

- **CA-01** — Acessar **Chat** pelo menu lateral/mobile abre `/chat` em tela cheia, sem header, footer ou sidebar da aplicação na página.
- **CA-02** — O botão **Voltar** no topo esquerdo navega para `/agents`.
- **CA-03** — Enviar um prompt escolhe um agente elegível, cria/reutiliza a conversa e renderiza a resposta em streaming.
- **CA-04** — Cada resposta do assistente exibe o nome do agente que a produziu.
- **CA-05** — Enviar uma continuação (“e agora?”) mantém o agente atual quando ele é elegível, sem trocar aleatoriamente.
- **CA-06** — Se o roteador escolher outro agente, a próxima resposta é de uma nova conversa do novo agente e o nome exibido muda.
- **CA-07** — **+** limpa a thread local e permite começar outra; fica desabilitado durante roteamento/streaming.
- **CA-08** — Sem agentes elegíveis, a página mostra a mensagem de indisponibilidade e o CTA **Ir para agentes**; a API responde `404`.
- **CA-09** — Com o classificador indisponível/inválido e um agente atual elegível, o chat continua com o agente atual; sem agente atual, usa o primeiro elegível em ordem estável.
- **CA-10** — Recarregar `/chat` perde a thread (comportamento esperado nesta entrega).
- **CA-11** — O botão **Parar** aborta o stream; o conteúdo parcial é exibido com aviso.
- **CA-12** — Enter envia, Shift+Enter quebra linha; o limite de 20.000 caracteres é respeitado e indicado.
- **CA-13** — Markdown é renderizado sem HTML cru; links e listas funcionam.
- **CA-14** — No modo mock (`VITE_API_MODE=mock`), o fluxo completo funciona com o handler de roteamento e o SSE simulado.
- **CA-15** — Em viewport mobile, o composer permanece acessível e o layout não quebra.
- **CA-16** — Todos os portões de `.docs/QA.md` do(s) workspace(s) tocado(s) passam.

## 12. Testes e QA

### Backend (`apps/api`)

- **Unitários** de `RouteChatAgentUseCase` com `AgentClassifierPort` fake:
  - nenhum agente elegível → `NoEligibleAgentError`;
  - um agente elegível → short-circuit sem chamar o classificador;
  - classificação válida;
  - classificação com id inexistente/não elegível;
  - classificação nula com agente atual elegível → mantém atual;
  - classificação nula sem agente atual → primeiro elegível em ordem estável;
  - erro/timeout do classificador → fallback;
  - validação de `history`/`currentAgentId` no schema.
- **Teste do adapter** `AiSdkAgentClassifier` com o AI SDK mockado: monta provider com base URL, aplica timeout, interpreta saída estruturada e faz parse de fallback.
- **E2E** de `POST /chat/route` com classificador fake injetado: `200` com `agentId`/`agentName`/`selectedBy`, `400` para payload inválido, `404` sem elegíveis e `401` sem sessão (se o harness de auth permitir).

### Web (`apps/web`)

- Testes de `chat-global-page` com Testing Library + MSW:
  - estado vazio e botão voltar;
  - envio feliz (roteamento → conversa → stream);
  - exibição do nome do agente;
  - ausência de agentes (`404`) com CTA;
  - erro de stream e parar;
  - **+** limpa a thread;
  - troca de agente cria nova conversa (verificar chamadas);
  - Enter/Shift+Enter e limite de caracteres.
- Teste do link **Chat** na sidebar/mobile (rota ativa).
- Playwright smoke: navegar a `/chat`, enviar prompt em modo mock, ver o nome do agente e a resposta final; testar mobile.

### Portões de qualidade

```sh
bun run lint
bun run check-types
bun run format
bun run --filter=api test
bun run --filter=web test
bun run build
bun run --filter=web test:e2e   # quando os browsers estiverem instalados
```

## 13. Riscos e dependências

- **AI SDK + Ollama:** o endpoint OpenAI-compatible e a saída estruturada variam por versão/modelo. Mitigação: `generateText` + `Output.object` com fallback para parser JSON textual, timeout curto e fallback determinístico.
- **Latência extra:** toda mensagem faz uma chamada de classificação. Mitigação: contexto curto, `maxTokens` baixo, short-circuit para um agente e preferência pelo agente atual.
- **Conflito com a ADR 0008:** resolvido pela [ADR 0009](../adrs/0009-chat-global-ai-sdk-router.md), que adota o AI SDK **apenas no roteamento** e marca a 0008 como parcialmente substituída.
- **Fragmentação de contexto:** trocar de agente abre outra conversa; o histórico visual permanece, mas o contexto do modelo não atravessa agentes. É o comportamento aceito.
- **Sem persistência da thread global:** reload perde o fio; as conversas individuais continuam no backend e aparecem no chat do agente.
- **Conversas “órfãs” no detalhe do agente:** conversas criadas pelo `/chat` aparecem na lista do agente. Aceito nesta entrega; não há exclusão automática.
- **Arquivos corrompidos:** a página `chat-global-page.tsx`, a spec anterior e o plano anterior estavam zerados; a página, a spec e o plano foram recriados.
- **Versões de pacotes:** conferir a documentação instalada de `ai`/`@ai-sdk/openai-compatible` antes de codar; não assumir APIs de versões antigas.
- **Dependência de Ollama:** sem Ollama, o chat real não responde; o modo mock e o fallback de roteamento devem continuar funcionando.

## 14. Decisões e Q&As

Perguntas da entrevista de requisitos (2026-12-10) e respostas aceitas:

1. **A spec existente estava corrompida. O que fazer?** → Recriar `chat-global-auto-route.md`, sobrescrevendo o arquivo zerado.
2. **O que é “JEV”?** → Vercel AI SDK.
3. **Até onde o AI SDK entra?** → Apenas no roteamento; execução/streaming continua no pipeline atual (LangChain + SSE, com tools, memória, RAG e aprovações).
4. **Provider do AI SDK?** → Ollama via API OpenAI-compatible (`@ai-sdk/openai-compatible` + `OLLAMA_BASE_URL/v1`).
5. **Como posicionar `/chat` e o link?** → Full-screen fora do `AppShell`; item **Chat** na sidebar desktop e no menu mobile.
6. **Continuidade ao recarregar?** → Thread apenas em memória, por agente; sem restauração ao recarregar.
7. **Função do botão “+”?** → Nova conversa (limpa a thread local).
8. **Identificar o agente?** → Sim, nome do agente no cabeçalho de cada resposta.
9. **Fallback do roteamento?** → Primeiro agente elegível em ordem estável quando o classificador não decidir.
10. **Mensagens de continuação?** → Rotear com contexto (últimas mensagens + agente atual) e preferir manter o agente atual, salvo escolha válida diferente.

### Defaults adotados

- **Botão de parar:** incluído porque o stream pode ser longo; aparece apenas durante a geração.
- **Ordem do menu:** **Chat** como primeiro item da navegação, antes de **Agentes**.
- **Atribuição:** o nome do agente vem da resposta de `/chat/route` e é guardado no estado da mensagem; não depende do evento SSE `start`.
- **Título da conversa:** o backend existente gera o título a partir da primeira mensagem; nenhuma UI de renomear no `/chat`.
- **Histórico enviado ao roteador:** últimas 8 mensagens, truncadas, suficiente para continuidade sem inflar o custo.

## 15. Referências

- `.docs/ARCHITECTURE.md` — chat, SSE e limites atuais.
- `.docs/DEVELOPMENT.md` — comandos, portas, Ollama e convenções de frontend/backend.
- `.docs/RULES.md` e `.docs/QA.md` — processo, planos, ADRs e portões.
- `.docs/BUSNIESS.md` — domínio de agentes customizados.
- `.specs/003-agent-chat.md` — contrato existente de conversas/mensagens e SSE.
- `.specs/_template.md` — template desta spec.
- `adrs/0003-langchain-ollama-chat-sse.md` — engine de chat atual.
- `adrs/0008-chat-global-agent-routing-llm-fallback.md` — decisão anterior (parcialmente substituída).
- `adrs/0009-chat-global-ai-sdk-router.md` — decisão vigente de adotar AI SDK apenas no roteamento.
- `apps/api/src/chat/` — controllers, use-cases, `ChatModelPort` e `LangChainOllamaChatModel`.
- `apps/api/src/agents/domain/agent.ts` — elegibilidade e dados do agente.
- `apps/web/src/features/chat/` — `streamAgentMessage`, tipos e `MarkdownContent`.
- `apps/web/src/app/router.tsx` — rota `/chat` fora do `AppShell`.
- `apps/web/src/components/app-shell/sidebar.tsx` — navegação lateral/mobile.
- `apps/web/src/features/chat-global/` — feature a recriar/implementar.
- `apps/web/src/mocks/handlers.ts` — handlers MSW do modo mock.
