---
title: Chat de agentes com LangChain + Ollama
status: concluída
created: 2026-11-16
updated: 2026-11-17
owner: a definir
type: feature
---

# Chat de agentes com LangChain + Ollama

> **Estado (2026-11-17):** implementado no backend e no console web, com persistência PostgreSQL, SSE, fallback de modelo, testes unitários/e2e e MSW. A validação com Ollama real é manual e depende do serviço local. Ver [`.plans/agent-chat-plan.md`](../.plans/agent-chat-plan.md) e [`adrs/0003-langchain-ollama-chat-sse.md`](../adrs/0003-langchain-ollama-chat-sse.md).

## 1. Contexto e problema

O CRUD de agentes (spec 001) permite cadastrar instruções, modelo e parâmetros, mas ainda não existe uma forma de **conversar** com o agente. A engine de conversação do produto é **LangChain + Ollama**.

O `apps/web` já possui a aba de detalhe do agente e o console mock-first. O `apps/api` ainda precisa concluir o CRUD da spec 001 antes de expor o chat real. O chat também exige persistência de conversas/mensagens e streaming, que não existem no schema atual.

## 2. Objetivo

Permitir que um operador converse com um agente na aba **Chat** do detalhe, usando a configuração ativa e um modelo Ollama via LangChain, com respostas em **streaming SSE**, histórico persistido em PostgreSQL e fallback de modelo configurável.

## 3. Escopo

### 3.1 Inclui

- Conclusão do CRUD da spec 001 (PrismaService, módulo de agentes, endpoints, validações e testes).
- Módulo `chat` no `apps/api`, em camadas `interface`/`application`/`domain`/`infrastructure`.
- Tabelas `conversations` e `messages` no PostgreSQL, com migração Prisma.
- Endpoints internos para listar/criar/consultar/excluir conversas e enviar mensagem com SSE.
- Adapter LangChain `ChatOllama` + `@langchain/core`, com resolução de modelo e fallback.
- Aba **Chat** em `/agents/:id?tab=chat`, com lista de conversas, histórico, composer, streaming, stop, erros e estados vazios.
- Handlers MSW para conversas e streaming simulado.
- Validação Zod, mapeamento de erros, testes unitários/e2e e testes de UI.
- Atualização de docs, specs, plano e ADR.

### 3.2 Não inclui

- Ferramentas/function calling, RAG, anexos, imagens, áudio ou execução de código.
- Cron/scheduler real de execução.
- Autenticação, autorização, multi-tenancy ou compartilhamento de conversas.
- Edição/exclusão de mensagens individuais, regeneração, branching ou retomada de stream após reload.
- Métricas de tokens/custo e retenção automática.
- UI de gerenciamento/download de modelos Ollama.
- Lock distribuído de streaming (multi-instância).
- Paginação de mensagens nesta entrega (histórico completo da conversa).

## 4. Personas e fluxos principais

**Persona:** operador interno que gerencia e testa agentes pelo console web.

### Fluxo principal — conversar

1. Operador abre o agente e seleciona a aba **Chat**.
2. Vê as conversas existentes ou o estado vazio; cria uma nova conversa.
3. Envia uma mensagem; a API valida agente/configuração, resolve o modelo Ollama e persiste a mensagem do usuário.
4. A API abre SSE e transmite a resposta token a token (`start` → `delta` → `done`).
5. O frontend renderiza o texto em formação e, ao concluir, atualiza o histórico.
6. Operador pode parar a geração, trocar de conversa ou excluir a conversa.

### Fluxos alternativos

- **Agente pausado:** UI desabilita o composer e a API responde `409` se chamada diretamente.
- **Sem configuração ativa:** UI mostra estado vazio com link para criar versão; API responde `409`.
- **Ollama indisponível:** API responde `503` antes do stream; UI mostra erro com orientação.
- **Modelo configurado inexistente:** fallback para `OLLAMA_MODEL`; a mensagem persistida registra o modelo resolvido.
- **Stop/erro durante stream:** resposta parcial é persistida como `FAILED` e a UI mostra o conteúdo parcial com aviso.

## 5. Requisitos funcionais

- **RF-01** — Criar conversa para um agente existente, com título opcional.
- **RF-02** — Listar conversas de um agente, da mais recente para a mais antiga.
- **RF-03** — Consultar uma conversa com todas as mensagens em ordem cronológica.
- **RF-04** — Excluir uma conversa e suas mensagens em cascata.
- **RF-05** — Enviar mensagem em uma conversa via `POST` com resposta SSE.
- **RF-06** — Usar `instructions` do agente como prompt de sistema e o histórico completo no contexto (limitado às últimas 40 mensagens completas).
- **RF-07** — Resolver o modelo da configuração ativa; se indisponível no Ollama, usar `OLLAMA_MODEL`.
- **RF-08** — Persistir mensagem do usuário antes do stream e a do assistente ao final (ou como `FAILED` em erro/stop).
- **RF-09** — Abortar a geração quando o cliente desconectar ou clicar em parar.
- **RF-10** — Impedir duas gerações simultâneas na mesma conversa na instância.
- **RF-11** — Atualizar automaticamente o título da conversa a partir da primeira mensagem quando nenhum título foi informado.
- **RF-12** — Expor o chat na aba do detalhe do agente, refletindo a conversa selecionada na URL (`?conversation=<id>`).
- **RF-13** — Cobrir o contrato no MSW para o modo mock, incluindo streaming.

## 6. Regras de negócio

- **RN-01** — Chat exige agente `ACTIVE` e configuração ativa; violações → `409` (`AGENT_INACTIVE`/`AGENT_WITHOUT_ACTIVE_CONFIG`).
- **RN-02** — Conteúdo do usuário: 1–20.000 caracteres após `trim`.
- **RN-03** — Título da conversa: 1–120 caracteres; ausente → gerado da primeira mensagem com até 60 caracteres.
- **RN-04** — Várias conversas por agente; ordenação por `updated_at desc`.
- **RN-05** — Modelo: `config.model` se disponível no Ollama; senão `OLLAMA_MODEL`. Se nenhum existir, `503` (`MODEL_UNAVAILABLE`).
- **RN-06** — `temperature`, `maxTokens` e opções conhecidas de `settings` são repassados ao `ChatOllama`; opções desconhecidas são ignoradas.
- **RN-07** — Contexto: `SystemMessage(instructions)` + últimas 40 mensagens completas + mensagem atual.
- **RN-08** — Mensagem do usuário é persistida antes do stream. Assistente é persistido ao concluir; em erro/stop, `status=FAILED` com conteúdo parcial e `error_message`.
- **RN-09** — Apenas uma geração ativa por conversa por instância; concorrente → `409` (`CONVERSATION_BUSY`).
- **RN-10** — Excluir agente remove conversas/mensagens; excluir conversa remove mensagens.
- **RN-11** — O stream envia `start`, `delta`, `done` ou `error`; comentários de heartbeat podem ser enviados.
- **RN-12** — Falha de modelo não reverte a mensagem do usuário já persistida.
- **RN-13** — Não há autenticação nesta entrega; a API é interna.

## 7. Modelo de dados

### 7.1 `conversations`

| Coluna       | Tipo           | Nulo | Default             | Regra                                 |
| ------------ | -------------- | ---- | ------------------- | ------------------------------------- |
| `id`         | `uuid`         | não  | `gen_random_uuid()` | PK                                    |
| `agent_id`   | `uuid`         | não  | —                   | FK → `agents.id`, `ON DELETE CASCADE` |
| `title`      | `varchar(120)` | sim  | `null`              | 1–120; auto-gerado após 1ª mensagem   |
| `created_at` | `timestamptz`  | não  | `now()`             | —                                     |
| `updated_at` | `timestamptz`  | não  | `now()`             | Atualizado ao adicionar mensagem      |

Índices: PK `id`; índice `(agent_id, updated_at)`.

### 7.2 `messages`

| Coluna            | Tipo                  | Nulo | Default             | Regra                                        |
| ----------------- | --------------------- | ---- | ------------------- | -------------------------------------------- |
| `id`              | `uuid`                | não  | `gen_random_uuid()` | PK                                           |
| `conversation_id` | `uuid`                | não  | —                   | FK → `conversations.id`, `ON DELETE CASCADE` |
| `role`            | `chat_message_role`   | não  | —                   | `USER` \| `ASSISTANT`                        |
| `content`         | `text`                | não  | —                   | 0–20.000 (parcial pode ser vazio)            |
| `status`          | `chat_message_status` | não  | `COMPLETE`          | `COMPLETE` \| `FAILED`                       |
| `error_message`   | `text`                | sim  | `null`              | Só para `FAILED`                             |
| `model`           | `varchar(120)`        | sim  | `null`              | Preenchido em respostas do assistente        |
| `created_at`      | `timestamptz`         | não  | `now()`             | —                                            |
| `updated_at`      | `timestamptz`         | não  | `now()`             | —                                            |

Índices: PK `id`; índice `(conversation_id, created_at)`.

### 7.3 Enums

- `chat_message_role`: `USER`, `ASSISTANT`.
- `chat_message_status`: `COMPLETE`, `FAILED`.

### 7.4 Migração

- Nova migração Prisma adiciona enums, tabelas, FKs e índices.
- Nenhuma tabela existente é alterada, exceto pelas relações Prisma.
- O cliente Prisma gerado passa a ficar em `apps/api/src/generated/prisma` para ser compilado dentro de `rootDir: src`.

## 8. Contratos/API

Base interna: `http://localhost:8080`. Sem autenticação.

### 8.1 `GET /agents/:id/conversations`

`200`:

```json
{
  "data": [
    {
      "id": "uuid",
      "agentId": "uuid",
      "title": "Resumo da reunião",
      "lastMessagePreview": "Aqui está o resumo...",
      "messageCount": 4,
      "createdAt": "2026-11-16T12:00:00.000Z",
      "updatedAt": "2026-11-16T12:01:00.000Z"
    }
  ]
}
```

- `404` → agente inexistente.

### 8.2 `POST /agents/:id/conversations`

```json
{ "title": "Opcional" }
```

- `201` → conversa criada.
- `400` → título inválido; `404` → agente inexistente.

### 8.3 `GET /agents/:id/conversations/:conversationId`

`200`:

```json
{
  "id": "uuid",
  "agentId": "uuid",
  "title": "Resumo da reunião",
  "createdAt": "2026-11-16T12:00:00.000Z",
  "updatedAt": "2026-11-16T12:01:00.000Z",
  "messages": [
    {
      "id": "uuid",
      "conversationId": "uuid",
      "role": "USER",
      "content": "Resuma a reunião.",
      "status": "COMPLETE",
      "errorMessage": null,
      "model": null,
      "createdAt": "2026-11-16T12:00:00.000Z",
      "updatedAt": "2026-11-16T12:00:00.000Z"
    }
  ]
}
```

- `404` → agente ou conversa inexistente (ou conversa de outro agente).

### 8.4 `DELETE /agents/:id/conversations/:conversationId`

- `204` sem corpo; `404` → inexistente.

### 8.5 `POST /agents/:id/conversations/:conversationId/messages`

```json
{ "content": "Resuma a reunião." }
```

- `200` com `Content-Type: text/event-stream` e eventos:

```
event: start
data: {"conversationId":"uuid","userMessageId":"uuid","assistantMessageId":"uuid","model":"qwen3:..."}

event: delta
data: {"content":"Aqui"}

event: done
data: {"assistantMessageId":"uuid","content":"Aqui está...","model":"qwen3:...","createdAt":"..."}
```

- `error`:

```
event: error
data: {"code":"MODEL_ERROR","message":"Não foi possível gerar a resposta."}
```

- Erros antes do stream: `400`, `404`, `409`, `503` no formato JSON do NestJS.
- Cabeçalhos: `Cache-Control: no-cache`, `Connection: keep-alive`, `X-Accel-Buffering: no` (quando suportado).

### 8.6 Erros

Formato NestJS:

```json
{
  "statusCode": 409,
  "message": ["O agente está pausado."],
  "error": "Conflict"
}
```

Códigos: `400`, `404`, `409`, `503`, `500`.

## 9. Arquitetura e organização

```
apps/api/src/
├── prisma/
│   ├── prisma.module.ts
│   └── prisma.service.ts
├── agents/
│   ├── agents.module.ts
│   ├── domain/            # entidades e porta AgentRepository
│   ├── application/       # use-cases e erros
│   ├── infrastructure/    # PrismaAgentRepository
│   └── interface/http/    # controller, schemas e presenter
└── chat/
    ├── chat.module.ts
    ├── domain/            # Conversation, Message, ConversationRepository, ChatModelPort
    ├── application/       # use-cases (CRUD + stream), erros e registry de streams
    ├── infrastructure/    # PrismaConversationRepository e LangChainOllamaChatModel
    └── interface/http/    # conversations controller, schemas e presenter
```

Regras de dependência:

- `domain` e `application` não importam NestJS, Express, Prisma, Zod nem LangChain.
- `interface/http` valida com Zod e converte para os use-cases.
- `infrastructure` implementa as portas.
- O `ChatModule` importa `AgentsModule` e usa `AgentRepository` para carregar o agente/configuração ativa.
- O stream é abstraído por `ChatModelPort`, permitindo adapter fake nos testes e futura troca de provider.
- `@Sse(..., { method: RequestMethod.POST })` + `@SseSignal()` no controller; o use-case orquestra persistência e geração.
- Imports relativos terminam em `.js`.

## 10. Requisitos não funcionais

- **Streaming:** latência de primeiro token limitada pelo Ollama; heartbeat a cada 15s; abort em desconexão.
- **Performance:** índices por agente/conversa; histórico limitado no contexto do modelo; volume esperado interno.
- **Segurança:** sem auth; não logar instruções, mensagens ou segredos por padrão; conteúdo renderizado como Markdown sem HTML cru.
- **Confiabilidade:** falhas do modelo não derrubam a API; mensagens `FAILED` ficam auditáveis; lock em memória documentado.
- **Acessibilidade:** composer com labels, `aria-live` no stream, foco visível, navegação por teclado, contraste.
- **Responsividade:** sidebar de conversas vira seletor no mobile.

## 11. Critérios de aceite

- **CA-01** — CRUD da spec 001 implementado e testado (endpoints, versionamento, ativação, erros).
- **CA-02** — Criar/listar/consultar/excluir conversas persiste e respeita o vínculo com o agente.
- **CA-03** — Enviar mensagem retorna SSE com `start`, `delta` e `done`; conteúdo final persistido como `COMPLETE`.
- **CA-04** — Erro/stop persiste resposta parcial como `FAILED` com `errorMessage`.
- **CA-05** — Agente `INACTIVE` ou sem config ativa retorna `409`; conversa/agente inexistente retorna `404`; payload inválido retorna `400`.
- **CA-06** — Fallback de modelo funciona; Ollama indisponível retorna `503`.
- **CA-07** — Título automático é gerado quando não informado.
- **CA-08** — Aba Chat exibe conversas, histórico, streaming, stop, erros e estados de agente pausado/sem config.
- **CA-09** — Modo mock cobre o contrato, incluindo streaming.
- **CA-10** — Testes unitários/e2e e portões de QA verdes.
- **CA-11** — Documentação, spec, plano e ADR atualizados; referências à engine anterior removidas.

## 12. Testes e QA

### Unitários (API)

- Use-cases de conversa e chat com repositórios/portas fake.
- Regras de agente inativo, sem config, conversa inexistente, concorrência e abort.
- Resolução de modelo (configurado disponível, fallback, indisponível).
- Persistência de resposta completa, falha e parcial.

### E2E (API)

- Fluxo CRUD de agente (spec 001) + criar conversa, enviar mensagem com adapter fake, consultar histórico e excluir.
- Casos `400`, `404`, `409`, `503`.
- Sem dependência de Ollama real; adapter fake injetado no módulo de teste.

### Web

- Testes de API/hook de chat (fetch SSE, stop, erros).
- Testes de componente da aba Chat (vazio, conversa, streaming, agente pausado).
- MSW com streaming simulado.
- Playwright: abrir agente, aba Chat, criar conversa, enviar mensagem e ver resposta mock.

### Portões

```sh
bun run lint
bun run check-types
bun run format
bun run --filter=api test
bun run --filter=api test:e2e
bun run --filter=web test
bun run build
```

## 13. Riscos e dependências

- **Ollama local:** necessário para validação manual; e2e usa adapter fake. Documentar `ollama serve` e `OLLAMA_MODEL`.
- **Contexto longo:** limitar a 40 mensagens pode perder contexto antigo; documentado.
- **Histórico sem paginação:** conversas muito longas aumentam o payload; próxima iteração deve paginar.
- **Lock em memória:** não cobre múltiplas instâncias; aceitável no MVP.
- **Prisma Client em `src/generated`:** precisa estar no `.gitignore` e ser regenerado no build/test.
- **Streaming em proxies:** Vite proxy e Nest precisam repassar SSE sem buffer; validar manualmente.
- **Engine anterior removida:** atualizar spec 001, ARCHITECTURE e INDEX para não tratar outra engine como integração planejada.

## 14. Decisões e Q&As

### Entrevista (`feature-concept`)

1. **Escopo:** CRUD + chat no mesmo ciclo, com commits separados por etapa.
2. **Local do chat:** aba **Chat** no detalhe do agente.
3. **Persistência:** conversas e mensagens no PostgreSQL.
4. **Streaming:** SSE.
5. **Modelo:** `config.model`, fallback para `OLLAMA_MODEL`.
6. **Engine:** LangChain + Ollama.
7. **Múltiplas conversas por agente:** sim.
8. **Título:** automático da primeira mensagem, sem rename nesta entrega.
9. **Exclusão de conversa:** sim.
10. **Markdown:** renderização segura sem HTML cru.
11. **Falha/stop:** persistir resposta parcial como `FAILED`.
12. **Chat apenas para agente ativo:** sim.

### Defaults aceitos

- Histórico completo na UI; contexto do modelo limitado às últimas 40 mensagens completas.
- Uma geração ativa por conversa por instância.
- Sem paginação de mensagens, rename, regeneração ou auth.
- Heartbeat SSE e `AbortController` no cliente.

## 15. Referências

- [`.specs/agents-crud.md`](./agents-crud.md) — contrato do CRUD e persistência base.
- [`.specs/web-agents-console.md`](./web-agents-console.md) — console web e modo mock.
- [`.docs/ARCHITECTURE.md`](../.docs/ARCHITECTURE.md) — stack e estado implementado.
- [`.docs/DEVELOPMENT.md`](../.docs/DEVELOPMENT.md) — comandos, portas e convenções.
- [`adrs/0002-prisma-postgres-agents.md`](../adrs/0002-prisma-postgres-agents.md) — decisão de persistência.
- [`@langchain/ollama`](https://www.npmjs.com/package/@langchain/ollama) e [`@langchain/core`](https://www.npmjs.com/package/@langchain/core).
- [NestJS SSE](https://docs.nestjs.com/http/server-sent-events) e [streaming responses](https://docs.nestjs.com/http/streaming-responses).
