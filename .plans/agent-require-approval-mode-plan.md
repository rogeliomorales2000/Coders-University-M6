# Plano — Modo de aprovação obrigatória por agente

Spec: [`../.specs/agent-require-approval-mode.md`](../.specs/agent-require-approval-mode.md)
Status: implementado
Data: 2026-11-30

## 1. Problema

O chat executa `call_mcp_tool`, `web_search_google` e `delegate_to_agent` imediatamente. Comandos SO já são sempre aprovados pela spec 005. Falta um controle por agente (toggle booleano, todas as conversas) que force aprovação explícita, por ação, antes de qualquer ação executável no escopo: OS, tools MCP, tools internas e delegação.

## 2. Decisões travadas (feature-concept)

- **Granularidade:** por ação. Cada tool/comando gera uma pendência com Aprovar/Negar.
- **Persistência:** nova tabela genérica `agent_action_approval_requests` (`MCP_TOOL_CALL`, `INTERNAL_TOOL`, `AGENT_DELEGATION`). Comandos SO continuam na tabela atual (já sempre aprovados). UI exibe as duas seções.
- **Toggle:** coluna dedicada `require_approval BOOLEAN NOT NULL DEFAULT false` em `agents_configs`.
- **Pós-aprovação:** executa, persiste resultado e mostra no card; o modelo **não** é retomado automaticamente. O usuário envia nova mensagem (ex.: “continue”) para incorporar o resultado — mesmo padrão atual dos comandos SO.
- **Delegação:** incluída no MVP. `delegate_to_agent` exige aprovação quando o toggle do agente de origem está ativo; ao aprovar, o backend executa o subagente e guarda a resposta.
- **Fora do MVP:** allowlist “permitir sempre”, múltiplos aprovadores, scheduler real (não existe no código), retomada automática do stream.

## 3. Arquitetura

### 3.1 Banco (Prisma)

`apps/api/prisma/schema.prisma`:

- `AgentConfig.requireApproval Boolean @default(false) @map("require_approval")`.
- Enums:
  - `AgentActionApprovalType { MCP_TOOL_CALL, INTERNAL_TOOL, AGENT_DELEGATION }`
  - `AgentActionApprovalStatus { PENDING, APPROVED, DENIED, EXECUTED, FAILED, CANCELED }`
- Model `AgentActionApprovalRequest`:
  - `id`, `conversationId`, `agentId`, `messageId?`, `type`, `payload Json`, `status`, `requestedAt`, `decidedAt?`, `decidedBy?`, `result Json?`, `errorMessage?`, `durationMs?`.
  - Relações com `Conversation` e `Agent` (Cascade), índices `(conversationId, status)` e `(agentId, requestedAt)`.
- Migração nova em `apps/api/prisma/migrations/<timestamp>_add_agent_action_approvals/migration.sql` (ALTER + CREATE TYPE/TABLE/INDEX/FK).
- Rodar `prisma generate` para atualizar `src/generated/prisma`.

### 3.2 API — módulo `apps/api/src/agent-approvals/`

- `agent-approvals.module.ts`: importa `PrismaModule` e `McpModule`; provê `AgentApprovalsService`, `WebSearchService`, `DelegationExecutorRegistry`; exporta serviço e registry; controller próprio.
- `agent-approvals.service.ts`:
  - `propose({ conversationId, agentId, messageId?, type, payload })`: valida conversa pertence ao agente, payload <= 16 KB, cria `PENDING`, loga.
  - `listPending(conversationId)`.
  - `approve(id, decidedBy='local-operator')`: claim atômico via `updateMany({ where: { id, status: 'PENDING' }, data: { status: 'APPROVED', ... } })`; se 0 → `404`/`409`. Executa por tipo:
    - `MCP_TOOL_CALL`: carrega servidor + credenciais, decifra, `mcpClient.callTool`, timeout 15 s.
    - `INTERNAL_TOOL`: `web_search_google` via `WebSearchService.search`.
    - `AGENT_DELEGATION`: usa `DelegationExecutorRegistry` (registrado pelo modelo LangChain) para rodar o subagente.
  - Sucesso → `EXECUTED` + `result`; erro → `FAILED` + `errorMessage`; `durationMs` em ambos.
  - `deny(id, decidedBy, reason?)`: claim → `DENIED`.
  - Helper `automationRequiresApproval(requireApproval)` para o contrato futuro de execuções agendadas (sem scheduler real no MVP).
- `delegation-executor.registry.ts`: registry simples (`register`/`execute`) para evitar dependência circular `ChatModule ↔ AgentApprovalsModule`. O `LangChainOllamaChatModel` registra no construtor.
- `agent-approvals.controller.ts`:
  - `GET /conversations/:conversationId/action-approvals?status=PENDING`
  - `POST /conversations/:conversationId/action-approvals/:id/approve`
  - `POST /conversations/:conversationId/action-approvals/:id/deny` (`{ reason? }`)
- `app.module.ts`: registrar `AgentApprovalsModule`.

### 3.3 Chat — gating

- `ChatModelInput` ganha `requireApproval?: boolean` e `approvalAgentId?: string`.
- `StreamChatMessageUseCase.stream` passa `requireApproval: params.config.requireApproval` e `approvalAgentId: params.agent.id`.
- `LangChainOllamaChatModel`:
  - Injeta `AgentApprovalsService` e `DelegationExecutorRegistry`; registra o executor de delegação.
  - `web_search_google`: se `requireApproval` → propõe `INTERNAL_TOOL` e retorna `PENDING_APPROVAL`; senão executa.
  - `call_mcp_tool`: se `requireApproval` → propõe `MCP_TOOL_CALL`; senão executa.
  - `delegate_to_agent`: se `requireApproval` → propõe `AGENT_DELEGATION` com `{ targetAgentId, message, conversationId, agentId: approvalAgentId, delegationDepth, maxDelegationDepth }`; senão executa inline.
  - `request_os_command`: inalterado (sempre propõe via spec 005), mas usa `approvalAgentId` para atribuição.
  - `list_mcp_servers` / `list_mcp_server_tools`: leitura, sempre executam.
  - Subagente (delegação inline ou aprovada): `requireApproval` do agente de destino e `approvalAgentId` do agente de origem, para que pendências aninhadas pertençam à conversa correta.
- Extrair a execução de delegação para um método privado reutilizado pelo tool e pelo registry.

### 3.4 Web — toggle e aprovações

- Tipos `AgentConfig`/`AgentConfigInput`: `requireApproval: boolean`.
- `agent-config-form-schema.ts`: campo `requireApproval`, defaults `false`, `configToFormValues` e `toAgentConfigInput`.
- `agent-config-fields.tsx`: `Field orientation="horizontal"` com `Switch` e texto:
  “Exigir aprovação antes de executar ações” — “Comandos SO, tools MCP, buscas web e delegações só executam após aprovação. Vale para todas as conversas.”
- `agent-config-spec.tsx` / histórico: exibir “Aprovação obrigatória: ativada/desativada”.
- `apps/web/src/features/chat/api/action-approvals.api.ts`: listar/aprovar/negar.
- `apps/web/src/features/chat/lib/action-approvals.ts`: `describeActionApproval` (rótulo + resumo seguro do payload) e `summarizeActionResult`.
- `agent-chat-panel.tsx`:
  - Buscar pendências genéricas junto das de SO (mesmo efeito/refresh após stream).
  - Seção “Aprovações pendentes (ações do agente)” com tipo, resumo, Aprovar/Negar.
  - Guardar a última aprovação resolvida (SO ou genérica) e exibir status + resultado/erro no card.
  - Aviso no topo do chat quando `agent.activeConfig.requireApproval === true`.
- MSW: handlers para `action-approvals` (lista vazia, approve/deny ecoando registro).

### 3.5 Testes

- API unit: `agent-approvals.service.spec.ts` (propose, approve MCP/INTERNAL/DELEGATION, falha, deny, conflito 409, helper de automação).
- API unit: schema de agente aceita `requireApproval`, default `false`.
- Web unit: `agent-config-form-schema.test.ts` (default/serialização).
- Web unit: `action-approvals.api.test.ts` (URLs/métodos) e `action-approvals.test.ts` (resumo de payload/resultado).
- Rodar `lint`, `check-types`, `format`, `test` da API, `build`.

## 4. Critérios de aceite (da spec)

- CA-01 toggle persistido na config.
- CA-02 com toggle ativo, ação do escopo não executa antes de aprovação; UI mostra pendência.
- CA-03 negar registra `DENIED` e não executa.
- CA-04 aprovar executa, persiste resultado e exibe.
- CA-05 toggle inativo mantém comportamento atual (SO continua sempre aprovado).
- CA-06 aprovar já resolvido → `409`, sem reexecução.
- CA-07 contrato de automação documentado/helper; sem scheduler real no MVP.

## 5. Riscos e mitigação

- **Ciclo de módulos:** evitado com `DelegationExecutorRegistry` (modelo registra executor; approvals não injeta `ChatModelPort`).
- **Dupla execução:** claim atômico `PENDING → APPROVED` antes de executar; retry vira `409`.
- **Delegação aninhada:** `approvalAgentId` garante que a pendência pertence à conversa/agente de origem.
- **Payload grande:** limite de 16 KB, resultado truncado, `errorMessage` truncado.
- **Migração sem banco:** gerar SQL manualmente no padrão das migrações existentes e rodar `prisma generate`; `migrate deploy` fica para o ambiente com `DATABASE_URL`.

## 6. Passos manuais de QA (após implementar)

1. `bun run --filter=api db:migrate` (ou `db:deploy`).
2. Criar/editar config de um agente e ativar “Exigir aprovação…”.
3. No chat, pedir uma busca web, uma tool MCP e uma delegação; confirmar que cada uma vira pendência.
4. Aprovar e conferir resultado no card; negar e conferir que nada executou.
5. Aprovar duas vezes o mesmo id e conferir `409`.
6. Desativar o toggle e confirmar execução direta (SO continua exigindo aprovação).
