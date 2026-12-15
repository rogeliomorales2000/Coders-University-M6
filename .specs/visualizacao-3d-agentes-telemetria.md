---
title: Visualização 3D de agentes com telemetria em tempo real
status: rascunho
created: 2026-12-07
updated: 2026-12-07
owner: usuário
type: feature
---

# Visualização 3D de agentes com telemetria em tempo real

## 1. Contexto e problema

O console web (`apps/web`) permite listar/gerenciar agentes e usar chat por conversa (SSE). O backend (`apps/api`) expõe CRUD de agentes, configs, aprovações (OS e ações internas), chat com LangChain/Ollama, MCP e RAG. **Não existe** visualização espacial dos agentes, **não existe WebSocket** nem um barramento de telemetria em tempo real para estado de execução/aprovações fora da tela de detalhe/chat.

Impacto: operadores não têm visão consolidada de quais agentes estão `running`, `waiting_approval`, `error`, `idle` ou `inactive`, nem atualização imediata quando eventos ocorrem em outras abas/fluxos.

**Arquivos/workspaces afetados (principais):**

- `apps/api`: novo módulo de telemetria (WebSocket gateway `ws`, serviço de emissão, persistência Prisma), endpoint `GET /agents/telemetry/snapshot`, instrumentação em `agents` (use-cases/controllers), `chat` (`ConversationStreamRegistry`/use-cases), `agent-approvals` (service), `os-commands` (service).
- `apps/web`: rota `src/routes/agents-3d-page.tsx`, registro em `src/app/router.tsx`, item “Visualização 3D” em `src/components/app-shell/sidebar.tsx`, feature `src/features/telemetry-3d/` (api, componentes, hooks, mocks), cliente WebSocket, fallback 2D, simulação em mock.
- `packages/*`: sem alteração prevista.

**Alvo (não existe hoje):** gateway WebSocket, tabela `agent_telemetry_events`, serviço de telemetria, snapshot REST, cena 3D e cliente WS no frontend.

## 2. Objetivo

Disponibilizar uma tela 3D em `/agents/3d` (dentro do `AppShell`) que exibe cada agente como orbe interativo com estado em tempo real (via WebSocket), carrega estado inicial via snapshot REST e mostra painel de diagnóstico ao clicar (incluindo últimos 10 eventos e link para detalhe). Critério de sucesso: um operador consegue identificar estados em < 2 s após evento real em ambiente local e navegar do painel ao detalhe do agente.

## 3. Escopo

### 3.1 Inclui

- Rota `/agents/3d` com item “Visualização 3D” na sidebar; cena na área de conteúdo do `AppShell` + botão “Tela cheia” (Fullscreen API).
- Cena 3D com **React Three Fiber + drei**: orbes + labels; cores/efeitos por estado; layout determinístico (ACTIVE no centro/anel, INACTIVE na periferia, ordem estável por `id`).
- Painel (overlay): nome, estado, descrição, “Instruções (resumo)” com expandir (preview truncado ~500 chars), modelo/trigger/cron/timezone da config ativa, último evento, até 10 eventos recentes, link para `/agents/:id`.
- Backend WebSocket nativo: `@nestjs/websockets` + adapter `ws`, caminho `GET /ws/telemetry` (upgrade). Auth por cookie JWT; se inválido/expirado, fechar com código `4401`. Reconexão no cliente com backoff; ao reconectar, refazer snapshot.
- `GET /agents/telemetry/snapshot` (autenticado): retorna agentes com estado derivado, `lastEvent`, `recentEvents` (até 10) e preview de instruções.
- Persistência híbrida: tabela `agent_telemetry_events` no Postgres + estado em memória (último estado por agente, buffer curto). Retenção: `AGENT_TELEMETRY_RETENTION_DAYS` (default 7), limpeza periódica.
- Eventos v1: `agent.created`, `agent.updated`, `agent.status_changed`, `agent.config_activated`, `agent.deleted`, `chat.started`, `chat.completed`, `chat.failed`, `approval.requested`, `approval.approved`, `approval.denied`. Sem deltas de tokens do chat.
- Estados: `inactive`, `idle`, `running`, `waiting_approval`, `error`.
- Modo mock (`VITE_API_MODE=mock`): simulador de telemetria no frontend.
- Fallback 2D acessível (grade/lista) quando WebGL indisponível.

### 3.2 Não inclui

- Executor/scheduler de agentes em background (filas/workers novos) nesta entrega.
- Deltas de streaming de resposta do chat como telemetria.
- Botões de executar/pausar na cena.
- Avatares GLTF ou cards 3D (apenas orbes + labels).
- Garantia de desempenho > 200 agentes (há aviso/documentação).
- Socket.IO ou SSE como transporte principal de telemetria.
- Mudanças no modelo de autenticação global.

## 4. Personas e fluxos principais

**Persona:** operador autenticado (mesmas permissões do console).

**F1 — Abrir visualização**

1. Usuário acessa `/agents/3d` pelo menu.
2. Frontend chama `GET /agents/telemetry/snapshot` com cookies. 401 segue fluxo padrão (`apiRequest` → redirect login quando aplicável).
3. Abre WS `ws(s)://…/ws/telemetry`. Se `4401`, exibir mensagem e orientar login/redirect conforme sessão.
4. Cena renderiza; clique no orbe abre painel.

**F2 — Chat em andamento (outra tela)**

1. Chat SSE em execução para um agente.
2. Backend emite `chat.started` → estado tende a `running` (respeitando RN-01).
3. Em conclusão: `chat.completed` → `idle` (ou `error` se última falha registrada); em falha: `chat.failed` → `error`.

**F3 — Aprovações**

1. `approval.requested` (OS ou action approval) → `waiting_approval`.
2. `approval.approved`/`approval.denied` → estado recalculado (RN-01).

**Estados de UI:** carregando (skeleton/overlay), vazio (sem agentes + link criar), erro de snapshot/WS (banner “Tentar novamente”), 401 (redirect login).

## 5. Requisitos funcionais

- **RF-01:** Rota `/agents/3d` registrada em `router.tsx`, item “Visualização 3D” na sidebar.
- **RF-02:** Cena 3D (R3F + drei) na área de conteúdo com botão “Tela cheia” (Fullscreen API no container da cena).
- **RF-03:** No mount, `GET /agents/telemetry/snapshot` com credenciais popula a cena.
- **RF-04:** Orbes + labels por agente; cor/efeito por estado visual.
- **RF-05:** Layout determinístico: `ACTIVE` central/anel, `INACTIVE` periferia; ordem estável por `id`.
- **RF-06:** Clique abre painel com: nome, estado, descrição, instruções (preview + expandir), config ativa (model, triggerType, cronExpression, timezone, requireApproval quando aplicável), último evento, até 10 eventos recentes, link `/agents/:id`.
- **RF-07:** WS `/ws/telemetry` autenticado por cookie; falha → close `4401`.
- **RF-08:** Eventos JSON: `{ type, agentId?, event: { type, payload, timestamp }, stateAfter? }` (ou formato equivalente documentado); servidor pode emitir `telemetry.snapshot_required` para orientar refetch.
- **RF-09:** Reconexão com backoff; ao reconectar, refazer snapshot antes de consolidar deltas.
- **RF-10:** Persistência em `agent_telemetry_events` + retenção por `AGENT_TELEMETRY_RETENTION_DAYS` (default 7) com job/rotina periódica.
- **RF-11:** Contrato de snapshot (200): `{ generatedAt, agents: [{ id, name, description, status, activeConfig, instructionsPreview, state, lastEvent, recentEvents }] }`. `activeConfig` pode ser `null`; `instructionsPreview` truncado (~500 chars).
- **RF-12:** Em mock, simulador local gera eventos compatíveis com o contrato, sem WS real obrigatório.
- **RF-13:** Fallback 2D acessível quando WebGL indisponível (lista/tabela com nome, estado, último evento, ação abrir painel/link detalhe).
- **RF-14:** Instrumentação em `agents` (CRUD/config), `chat` (start/completo/falha), `agent-approvals` e `os-commands` (requested/approved/denied). Emissão best-effort com log; não quebra fluxo principal.
- **RF-15:** `DEVELOPMENT.md` documenta `AGENT_TELEMETRY_RETENTION_DAYS`, caminho do WS e notas de proxy/CORS se necessário.

## 6. Regras de negócio

- **RN-01 (prioridade de estado):** se `Agent.status === INACTIVE` → `inactive`. Senão: há aprovação pendente observável (OS ou action approval PENDING para o agente no escopo atual) → `waiting_approval`; se há chat/stream ativo em memória para o agente → `running`; se o último evento de chat relevante foi falha e não há ativo/pendente → `error`; caso contrário → `idle`. Implementação pode usar `ConversationStreamRegistry` e contagens de pendências via Prisma (snapshot) como fonte inicial.
- **RN-02:** “Reasoning” = resumo de `instructions` (e `description`) apenas.
- **RN-03:** Payload de telemetria não deve conter segredos nem dados sensíveis de env/credenciais; truncar campos longos e usar resumos (ex.: não enviar stdout/stderr completos de OS em telemetria, apenas tipo/status).
- **RN-04:** `DELETE`/purge de eventos com `created_at < now() - N days`, `N >= 1`, default 7.
- **RN-05:** Alvo de UX até 200 agentes; acima disso exibir aviso não bloqueante.
- **RN-06:** Simulador mock usa os mesmos tipos de `type` e estrutura JSON do contrato real.
- **RN-07:** Fechamento WS auth usa código `4401`.

## 7. Modelo de dados

### Tabela `agent_telemetry_events` (proposta)

- `id` UUID PK (`gen_random_uuid()`)
- `agent_id` UUID NOT NULL, FK → `agents.id` ON DELETE CASCADE
- `type` VARCHAR(80) NOT NULL
- `payload` JSONB NOT NULL DEFAULT `'{}'`
- `created_at` TIMESTAMPTZ(3) NOT NULL DEFAULT now()

**Índices:** (`agent_id`, `created_at` DESC); (`created_at`) para retenção.

**Migrações:** Prisma migrate; SQL manual apenas se necessário. Limpeza apenas por rotina de retenção (não em fluxos de negócio normais).

## 8. Contratos/API

### REST

- `GET /agents/telemetry/snapshot` — 200 `{ generatedAt, agents: TelemetryAgentSnapshot[] }`, 401 padrão, 500 genérico.

**Tipo sugerido (frontend/backend alinhado em documentação):**

```ts
type TelemetryState =
  "inactive" | "idle" | "running" | "waiting_approval" | "error";
interface TelemetryAgentSnapshot {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "INACTIVE";
  activeConfig: {
    model: string | null;
    triggerType: "MANUAL" | "CRON";
    cronExpression: string | null;
    timezone: string;
    requireApproval: boolean;
  } | null;
  instructionsPreview: string;
  state: TelemetryState;
  lastEvent: {
    type: string;
    timestamp: string;
    payloadSummary?: string;
  } | null;
  recentEvents: Array<{
    type: string;
    timestamp: string;
    payloadSummary?: string;
  }>;
}
```

### WebSocket

- Path: `/ws/telemetry`. Autenticação via cookie `auth_token`. Close `4401` se inválido/ausente/expirado conforme política definida na implementação.
- Servidor → cliente: `telemetry.event` (com `agentId`, `event`, `stateAfter` opcional) e opcional `telemetry.snapshot_required`.
- Cliente → servidor: nenhum obrigatório no v1 (pode adicionar heartbeat depois).

### Endpoints existentes

- Sem breaking changes obrigatórios; telemetria é efeito colateral instrumentado.

## 9. Arquitetura e organização

**Backend (`apps/api`)**

- Módulo sugerido `telemetry/`: `domain/`, `application/` (serviço/emit use-cases internos), `infrastructure/` (Prisma repository, gateway WS), `interface/` (controller snapshot). ESM, imports `.js`.
- `AgentTelemetryService.emit(...)` centraliza gravação (best-effort) e broadcast para clientes WS do agente (ou broadcast global + filtro no cliente no v1; definir na implementação, preferir broadcast por canal lógico documentado).
- Gateway com `@WebSocketGateway({ path: '/ws/telemetry' })` + adapter `ws`; validação JWT no `handleConnection`.
- Instrumentar: `AgentsModule`/use-cases, `ChatModule` (stream registry + use-case), `AgentApprovalsModule`/service, `OsCommandsModule`/service.
- Retenção: rotina periódica (ex.: `setInterval` com env para desabilitar em testes) ou uso de `@nestjs/schedule` **somente se já presente no projeto**; caso contrário, implementar mínimo documentado.

**Frontend (`apps/web`)**

- Rota `agents-3d-page.tsx`, link na sidebar, dentro do `AppShell`.
- Feature `src/features/telemetry-3d/`: `api/` (snapshot, tipos), `components/` (scene, orbs, panel, fallback 2D), `hooks/` (useTelemetrySocket, useTelemetrySnapshot), `mocks/` (simulador).
- R3F + drei; estado da cena em store/hook dedicado; evitar mutações pesadas no loop de render.
- Cliente WS com reconexão exponencial e refetch snapshot em reconexão bem-sucedida.

**Dependências a instalar (a confirmar na implementação):**

- API: `@nestjs/websockets`, `ws`, `@types/ws` (se necessário para tipagem).
- Web: `three`, `@react-three/fiber`, `@react-three/drei` (e ajustar TS/Vite se precisar).

## 10. Contratos e tipos (detalhe)

- Datas em ISO 8601 UTC.
- `payloadSummary` opcional em eventos resumidos (string curta, ex.: “aprovação solicitada (MCP tool)”, “chat iniciado”).
- Limites sugeridos: `payload` JSONB até ~16 KB por evento (aplicação), `instructionsPreview` até 500 caracteres.

## 11. Critérios de aceite

- **CA-01:** Usuário autenticado em `/agents/3d` vê agentes do snapshot; `INACTIVE` na periferia, `ACTIVE` no centro/anel, ordem estável por `id`.
- **CA-02:** WS sem cookie válido fecha com `4401`; UI informa sessão inválida e orienta login/redirect conforme fluxo atual.
- **CA-03:** Início de chat gera `chat.started` e estado do agente muda para `running` na cena em até ~2 s (local).
- **CA-04:** `chat.completed` → `idle`; `chat.failed` → `error` (salvo pendência/execução ativa por RN-01).
- **CA-05:** `approval.requested` → `waiting_approval`; após aprovado/negado, estado recalculado por RN-01.
- **CA-06:** Clique no orbe abre painel com campos de RF-06; link leva a `/agents/:id`.
- **CA-07:** Sem WebGL, fallback 2D exibe nome, estado, último evento e permite abrir detalhe/painel equivalente.
- **CA-08:** Com `VITE_API_MODE=mock`, cena funciona com simulador (sem WS real) e painel/fallback utilizáveis.
- **CA-09:** `agent_telemetry_events` persiste `agent_id`, `type`, `payload`, `created_at`; rotina de retenção respeita `AGENT_TELEMETRY_RETENTION_DAYS`.
- **CA-10:** `bun run lint`, `bun run check-types`, `bun run format`, `bun run build` passam; testes unitários novos para serviço de telemetria e mapeamento de estado passam.

## 12. Riscos e mitigação

| Risco                                  | Mitigação                                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Incompatibilidade versões Nest 12 / ws | Verificar antes de instalar; fixar versões; teste de startup da API.                             |
| Telemetria espalhada/duplicada         | `AgentTelemetryService` único; emitir em use-cases/orquestração.                                 |
| Estado inconsistente entre fluxos      | RN-01 documentada; snapshot refaz estado a partir de pendências/stream registry quando possível. |
| Performance labels/texto em R3F        | Limitar 200 agentes, usar HTML overlay com cautela ou simplificar; aviso se exceder.             |
| Vazamento de dados sensíveis           | Sanitizar payloads (sem secrets/env/comandos completos); revisar em code review.                 |
| WS + proxy/CORS em dev                 | Definir path/origin no gateway; documentar em `DEVELOPMENT.md`.                                  |

## 13. Q&As e decisões (entrevista)

1. Escopo sem executor real: telemetria + WS + 3D, contrato compatível com futuro runner.
2. “Reasoning” no painel = instruções/descrição (não raciocínio do modelo).
3. WebSocket nativo `@nestjs/websockets` + `ws`.
4. React Three Fiber + drei.
5. Histórico híbrido (memória + Postgres), retenção `AGENT_TELEMETRY_RETENTION_DAYS` default 7.
6. Rota `/agents/3d` no AppShell com botão Fullscreen API.
7. Eventos v1 sem deltas throttled de chat.
8. Estados: `inactive, idle, running, waiting_approval, error`.
9. Layout determinístico (ACTIVE centro/anel, INACTIVE periferia).
10. Visual: orbes + labels.
11. Painel com últimos 10 eventos + link detalhe.
12. Snapshot REST + WS deltas; reconexão refaz snapshot.
13. Alvo até ~200 agentes.
14. Auth WS por cookie JWT; `4401` em inválido/expirado.
15. Mock simula telemetria.
16. Fallback 2D acessível.
