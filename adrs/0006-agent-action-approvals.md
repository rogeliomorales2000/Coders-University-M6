# ADR 0006: Aprovação obrigatória por ação para agentes

- **Status:** Aceito
- **Data:** 2026-11-30

## Contexto

O chat do agente já executa ferramentas internas (`web_search_google`), ferramentas MCP (`call_mcp_tool`) e delegação entre agentes (`delegate_to_agent`) assim que o modelo as solicita. Comandos no SO já passam por aprovação obrigatória por comando (spec 005, tabela `OsCommandApprovalRequest`). Faltava um controle por agente, aplicável a todas as conversas, que impedisse a execução de ações com efeito sem aprovação explícita do operador.

A spec `agent-require-approval-mode.md` define um toggle na configuração do agente com granularidade **por ação** e fluxo semelhante a “plan mode”: o agente propõe, o usuário aprova ou nega, e só então a ação executa.

## Decisão

### Configuração do agente

- Adicionar `require_approval BOOLEAN NOT NULL DEFAULT false` em `agents_configs` (model Prisma `AgentConfig.requireApproval`).
- O valor pertence à **versão da configuração**, como os demais campos (`model`, `temperature`, etc.), e vale para todas as conversas que usam aquela configuração ativa.
- O console web expõe um `Switch` “Exigir aprovação antes de executar ações” no formulário de configuração, com o campo também exibido no resumo/histórico.

### Persistência de pendências

- Nova tabela genérica `agent_action_approval_requests` (model `AgentActionApprovalRequest`) para ações que não são comandos OS:
  - `type`: `MCP_TOOL_CALL`, `INTERNAL_TOOL`, `AGENT_DELEGATION`;
  - `payload` JSON com os detalhes da ação proposta;
  - `status`: `PENDING`, `APPROVED`, `DENIED`, `EXECUTED`, `FAILED`, `CANCELED`;
  - `requestedAt`, `decidedAt`, `decidedBy`, `result`, `errorMessage`, `durationMs`;
  - relação com `Conversation` e `Agent`, índices por `(conversationId, status)` e `(agentId, requestedAt)`.
- Comandos OS continuam em `OsCommandApprovalRequest` (spec 005). A UI do chat exibe as duas seções separadamente, evitando dois fluxos concorrentes para o mesmo tipo de ação.

### Gating no chat

- `ChatModelInput` recebe `requireApproval` e `approvalAgentId`.
- Com o toggle ativo:
  - `web_search_google` propõe `INTERNAL_TOOL` em vez de buscar;
  - `call_mcp_tool` propõe `MCP_TOOL_CALL` em vez de invocar o servidor;
  - `delegate_to_agent` propõe `AGENT_DELEGATION` em vez de executar o subagente;
  - `request_os_command` continua sempre propondo (spec 005), agora atribuído ao agente de origem.
- Ferramentas de leitura (`list_mcp_servers`, `list_mcp_server_tools`) continuam executando, pois não alteram estado.
- Em delegação aninhada, o subagente usa o `requireApproval` da **sua própria** configuração e o `approvalAgentId` do agente de origem, garantindo que a pendência pertença à conversa correta.

### Execução após aprovação

- `POST .../approve` faz claim atômico `PENDING → APPROVED` (`updateMany`), executa a ação e grava `EXECUTED` + resultado, ou `FAILED` + erro/duração.
- `POST .../deny` faz claim atômico `PENDING → DENIED` com motivo opcional.
- Repetir approve/deny de uma pendência já resolvida retorna `409 Conflict` e não reexecuta.
- O resultado fica registrado e visível no card do chat. **O modelo não é retomado automaticamente**; o usuário envia nova mensagem (por exemplo, “continue”) para incorporar o resultado — mesmo comportamento dos comandos OS.

### Execuções agendadas/automáticas

Não existe scheduler real no código hoje (apenas `triggerType`/`cronExpression` na configuração). O contrato fica documentado no serviço como `automationRequiresApproval(requireApproval)`: qualquer scheduler futuro deve consultar o toggle e **nunca executar ações do escopo silenciosamente** para agentes com aprovação obrigatória. A política concreta (bloquear o job, criar pendência e aguardar, notificar) será definida quando o scheduler for implementado.

## Consequências

- Agentes existentes continuam com o comportamento atual (`require_approval = false`).
- Comandos OS seguem exigindo aprovação independentemente do toggle, como antes.
- O fluxo de chat ganha latência e uma etapa humana para agentes cautelosos, por desenho.
- A tabela genérica evita duplicar modelos por tipo e permite adicionar novos tipos de ação no futuro.
- A ausência de retomada automática mantém a implementação simples e explícita para o usuário.
