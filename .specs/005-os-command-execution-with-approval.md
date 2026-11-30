# Spec 005 — Execução de comandos no SO com aprovação obrigatória

> **Status:** Rascunho (aguardando implementação)  
> **Data:** 2026-11-25  
> **Pré-requisitos:** chat/agentes existentes (`apps/api`, `apps/web`), fluxo de mensagens SSE.

## 1. Resumo

Permitir que agentes, quando instruídos/permitidos pelo contexto do agente, proponham **execução de comandos no sistema operacional do host onde a API roda**. **Toda execução exige aprovação explícita do usuário antes de cada comando** (botão/ação de permitir). O objetivo é capacitar automações controladas, com trilha de auditoria e limites claros.

> **Alto risco:** execução de shell é perigosa. Esta spec define guardrails mínimos; a implementação deve ser conservadora (allowlist, timeout, cwd restrito) e pode ser desabilitada por configuração.

## 2. Decisões fechadas (alinhamento)

- **Aprovação:** sempre pedir permissão ao usuário **antes de cada comando** (não há “permitir sempre” nesta versão, a menos que especificado depois).
- **Escopo inicial:** comandos executados no SO do processo da API (mesma máquina). Execução remota/containers ficam fora desta fase.
- **Quem pode propor:** o agente (via tool/fluxo definido) quando a configuração do agente permitir (campo de permissão a definir, ex.: `allowOsCommands: boolean` na config do agente).
- **Frontend:** deve exibir o comando proposto, contexto (agente/conversa), e ações **Permitir** / **Negar**; só após “Permitir” o backend executa.

## 3. Escopo

### 3.1 Incluído

- Modelo de dados/flags para permitir ou não comandos SO por agente (ex.: em `AgentConfig.settings` ou campo dedicado — decidir na implementação; preferir explícito).
- Fluxo assíncrono: agente gera proposta de comando → API persiste estado “pendente de aprovação” → UI mostra e coleta decisão → API executa se aprovado → resultado volta ao chat (mensagem de sistema/tool result).
- Execução com: `timeout` configurável, `cwd` restrito (ex.: diretório do repo ou allowlist), captura de `stdout`/`stderr` (limite de tamanho), código de saída.
- Logs/auditoria: quem aprovou (usuário/sessão), comando (ou hash + comando truncado conforme política), timestamp, resultado (sucesso/falha/negado), duração.
- Desligamento por env (ex.: `OS_COMMANDS_ENABLED=false` desativa totalmente).

### 3.2 Fora de escopo (esta fase)

- Sandbox forte (containers/VM) — recomendado como evolução.
- “Permitir sempre” por comando ou por agente.
- Execução em máquinas remotas.
- Streaming de output em tempo real (pode ser fase 2).

## 4. Fluxo funcional (alto nível)

1. Usuário conversa com agente; agente decide que precisa executar um comando e chama uma tool interna `propose_os_command` (nome ilustrativo) com `{ command, reason? }`.
2. Backend valida: feature habilitada, agente autorizado, comando dentro de políticas básicas (tamanho, caracteres proibidos opcionais), cria registro `pending` vinculado à conversa/mensagem.
3. Frontend recebe evento (SSE ou polling/refresh) indicando aprovação pendente e mostra UI de confirmação.
4. Usuário clica **Permitir** ou **Negar**:
   - **Negar:** registra auditoria, notifica o agente/fluxo (ex.: tool result “negado pelo usuário”).
   - **Permitir:** backend executa comando com restrições, registra auditoria + output resumido, retorna resultado ao fluxo do agente/chat.
5. Resultado é exibido no chat como mensagem/tool output conforme padrão do produto.

## 5. Políticas de segurança mínimas (obrigatórias na implementação)

- **Env kill switch:** `OS_COMMANDS_ENABLED` (default `false` em produção até liberação explícita).
- **Timeout** obrigatório (ex.: max 60s, configurável).
- **Tamanho máximo** do comando e do output capturado (evitar abuso/memória).
- **CWD restrito** a um diretório permitido (ex.: raiz do workspace da API ou lista configurável).
- **Proibição de shell interpolado perigoso** é difícil de garantir totalmente; documentar riscos e considerar allowlist de comandos iniciais (fase 2) se necessário.
- **Nunca** executar automaticamente sem aprovação registrada.
- Logs devem evitar vazar segredos acidentais quando possível (best effort), mas não há garantia — orientar usuários a não pedir comandos que imprimam segredos.

## 6. Contrato de dados (proposto)

### 6.1 Entidade `OsCommandApprovalRequest` (persistência sugerida: nova tabela Prisma)

Campos mínimos:

- `id` (uuid), `conversationId` (uuid, FK conversa), `agentId` (uuid, FK agente)
- `messageId` (uuid opcional) — mensagem do assistente que originou a proposta (para UI ancorar)
- `command` (text, limitado a ex. 8 KB), `reason` (varchar/text opcional, ex. 2 KB)
- `status`: `PENDING` | `APPROVED` | `DENIED` | `EXECUTED` | `FAILED` | `CANCELED`
- `requestedAt`, `decidedAt`, `decidedBy` (string opcional; ex. `"local-user"` até existir auth)
- `exitCode` (int nullable), `stdout` (text/snippet limitado, ex. 32 KB), `stderr` (text/snippet limitado), `errorMessage` (text nullable), `durationMs` (int nullable)
- `cwdUsed` (varchar opcional), `timeoutMs` (int)

Índices: `(conversationId, status)`, `(agentId, requestedAt)`.

Alternativa (menor mudança): armazenar no metadata de uma mensagem do chat — aceitável apenas se o fluxo já centraliza tudo em mensagens; **preferir tabela dedicada** para consultas/auditoria.

## 7. API (proposta)

Base: sob o mesmo estilo da API existente (`apps/api`).

- `GET /conversations/:conversationId/os-command-approvals?status=PENDING`  
  Lista solicitações (para carregar pendências ao abrir chat).

- `POST /conversations/:conversationId/os-command-approvals/:id/approve`  
  Corpo vazio ou `{}`. Executa o comando se `status === PENDING` e feature habilitada; retorna o registro atualizado (`EXECUTED` ou `FAILED`).

- `POST /conversations/:conversationId/os-command-approvals/:id/deny`  
  Corpo opcional `{ reason?: string }`. Marca `DENIED`, registra `decidedAt/decidedBy`.

Regras:

- Todas validam que a conversa pertence ao contexto esperado.
- `approve` deve ser idempotente no sentido prático: se já não está `PENDING`, retornar estado atual ou `409`.

## 8. Eventos em tempo real (SSE)

Opções:

- **A (recomendada):** estender o stream do chat (SSE existente) com eventos como `os_command_pending` e `os_command_resolved`, incluindo o payload da solicitação.
- **B:** endpoint SSE dedicado `GET /conversations/:id/os-command-approvals/stream`.

Payload mínimo do evento `os_command_pending`:

```json
{
  "id": "uuid",
  "conversationId": "uuid",
  "agentId": "uuid",
  "messageId": "uuid | null",
  "command": "string",
  "reason": "string | null",
  "status": "PENDING",
  "requestedAt": "ISO-8601"
}
```

`os_command_resolved` inclui `status`, `exitCode`, `stdoutSnippet`/`stderrSnippet` ou `errorMessage`, `decidedAt`.

## 9. Fluxo no frontend (console web)

- No painel de chat da conversa, quando chegar `os_command_pending`: mostrar um **card de aprovação** fixo na thread (ou seção “Ações pendentes”) com:
  - comando em bloco mono, `reason` se houver, nome do agente.
  - botões **Permitir** e **Negar** (desabilitar após clique, loading).
- Ao aprovar: exibir estado “Executando…” até `os_command_resolved`; então mostrar resultado (resumo de stdout/stderr/exit code) inline.
- Ao negar: mostrar estado “Negado pelo usuário”.
- Se o usuário sair e voltar, `GET .../os-command-approvals?status=PENDING` repopula pendências.

## 10. Configuração e env (proposta)

- `OS_COMMANDS_ENABLED` (default `false`).
- `OS_COMMANDS_TIMEOUT_MS` (default `30000`, max sugerido `60000`).
- `OS_COMMANDS_MAX_OUTPUT_CHARS` (default `32768`).
- `OS_COMMANDS_CWD` (default: raiz segura do repo/workspace permitido; validar que está dentro de allowlist de paths).
- Permissão por agente: inicialmente em `AgentConfig.settings.allowOsCommands` (boolean). Se ausente, tratar como `false`.

## 11. Critérios de aceite

- [ ] Com `OS_COMMANDS_ENABLED=false`, nenhuma execução ocorre e a API retorna erro/estado claro (ex. 403/409 com mensagem) ao tentar aprovar.
- [ ] Nenhum comando é executado sem `POST .../approve` explícito para um request `PENDING`.
- [ ] Negar marca `DENIED` e registra `decidedAt/decidedBy`.
- [ ] Aprovar executa com timeout e truncamento de output; falhas viram `FAILED` com `errorMessage`.
- [ ] UI exibe pendências e permite aprovar/negar; estado sincroniza via SSE ou refetch.
- [ ] Logs/auditoria mínimos registrados no backend.

## 12. Open questions

- Identidade de `decidedBy` sem sistema de auth completo (usar `"local-operator"` ou header futuro).
- Incluir ou não `stdout/stderr` completos via download separado (fora do escopo inicial).
- Política de allowlist de comandos na v1 (recomendado adotar lista mínima depois do primeiro rollout).
