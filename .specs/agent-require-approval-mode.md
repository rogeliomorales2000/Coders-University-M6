---
title: Modo de aprovação obrigatória para agentes (plan/approval mode)
status: concluída
created: 2026-11-27
updated: 2026-11-30
owner: usuário
type: feature
---

# Modo de aprovação obrigatória para agentes (plan/approval mode)

## 1. Contexto e problema

Hoje o chat executa fluxos do agente (incluindo ferramentas como web search, ferramentas MCP e comandos no SO quando habilitados) conforme o design atual: algumas ações podem ocorrer sem um passo explícito de “aprovar o plano” antes da execução. A spec **005** (`005-os-command-execution-with-approval.md`) já define aprovação obrigatória **por comando OS proposto**; porém não há um controle unificado no **agente/config** que force revisão/aprovação antes de **qualquer ação executável** (OS, MCP, tools internas) em todas as conversas e, no futuro, em execuções agendadas/automáticas.

Isso gera risco operacional e falta de previsibilidade: operadores querem que certos agentes (“modo cauteloso”) **nunca executem ações** sem aprovação explícita do usuário, de forma semelhante a um “plan mode”: o agente apresenta o que pretende fazer (plano/ações propostas) e só prossegue após aprovação.

Arquivos/workspaces relevantes (confirmar no código): `apps/api` (`chat`, `os-commands`, `mcp`, tools do chat como web search), `apps/web` (configurações do agente, chat/UI de aprovação). Itens “Alvo”: execução agendada/automática ainda pode não existir em plenitude (ver `.docs/ARCHITECTURE.md`); esta spec define o contrato para quando existir.

## 2. Objetivo

Introduzir um **toggle booleano** na configuração do agente (aplicável a **todas as conversas** do agente) que, quando ativado, exige **aprovação explícita do usuário** antes da execução de ações executáveis do agente (no MVP: **comandos no SO**, **chamadas de ferramentas MCP** e **ferramentas internas** como busca web, conforme inventário do chat), adotando um fluxo **semelhante a plan mode** (proposta/plano ou propostas de ações em etapas, aprovadas antes de executar). Resultado mensurável: com o toggle ativo, nenhuma ação executável listada no escopo ocorre sem um registro de aprovação do usuário vinculado à conversa/contexto.

## 3. Escopo

### 3.1 Inclui

- Campo booleano (nome final a definir na implementação, ex.: `requireApproval` ou `planApprovalMode`) nas **configurações/versionadas do agente** (`AgentConfig`/settings), editável no **console web** (UI de configs/edição), com descrição clara em pt-BR.
- Regra: se o toggle estiver **ativo**, o agente **não pode executar** ações executáveis do escopo sem **aprovação explícita do usuário** (aprovação registrada).
- **MVP (ação executável em escopo inicial):**
  - Execução de comandos no SO: integrar com o fluxo de aprovação já previsto na **spec 005** (toda proposta de comando exige aprovação); o toggle do agente pode ser **pré-requisito/habilitador** adicional ou reforço (definir na implementação para evitar duplicidade conflitante).
  - Chamadas de **tools MCP** propostas pelo agente durante o chat: exigir aprovação antes de invocar a ferramenta (fluxo de aprovação no chat/UI).
  - **Ferramentas internas** do chat atualmente executáveis (ex.: web search / scraping conforme implementação existente): exigir aprovação antes de executar (ou exigir aprovação do “plano/passo” que inclui essas ações) — escopo exato dos tools internos listado na implementação.
- **Modelo de aprovação (alinhado a “plan mode”)**: o sistema deve permitir que o agente **proponha** ações/plano e o usuário **aprove** (ou negue) antes da execução. A forma concreta pode ser:
  - aprovação **por ação/proposta** (cada tool/comando proposto gera item pendente), e/ou
  - aprovação de **plano agregado** em uma etapa — a decisão final de UX/técnica fica para o plano de implementação, desde que atenda: “nada executado sem aprovação” quando o toggle ativo.
- **Aplicação:** em **todas as conversas** do agente (não por conversa individual no MVP, salvo decisão futura).
- **Aplicação futura:** o mesmo toggle/regras devem ser considerados para **execuções agendadas/automáticas** (quando existirem): ações executáveis exigem aprovação ou o agendamento fica bloqueado/adiado conforme política definida no plano (registrar decisão).
- Auditoria mínima: quem aprovou/negou, quando, qual proposta/ação (referência), resultado (aprovado/negado/executado/falhou).

### 3.2 Não inclui

- Alterar o comportamento de aprovação já detalhado na spec 005 além da integração necessária com o toggle do agente (a spec 005 permanece referência para OS commands).
- “Permitir sempre” / allowlist persistente por ferramenta no MVP (pode ser evolução).
- UI completa de editor visual de “planos” complexos se não necessário; o mínimo é clareza sobre o que será executado e botões Aprovar/Negar (ou equivalente).
- Execução remota de comandos fora do host da API (fora do escopo da spec 005).
- Suporte a múltiplos aprovadores ou fluxo de aprovação em equipe no MVP.

## 4. Personas e fluxos principais

- **Operador/configurador**: ativa/desativa o toggle em configurações do agente no console web; entende que, com ativo, o agente pedirá aprovação antes de ações executáveis.
- **Usuário do chat**: conversa com agente com toggle ativo; recebe propostas de ações (comando OS, uso de tool MCP, busca web, etc.) e deve **Aprovar** ou **Negar** antes que cada ação (ou conjunto aprovado) seja executada; vê resultado após execução ou mensagem de negação.
- **Sistema (futuro, agendado)**: ao executar tarefa agendada de um agente com toggle ativo, deve **não executar ações automaticamente** sem aprovação prévia registrada — política exata (fila de aprovação, falha do job, notificação) definida na implementação/plano.

Fluxos principais:

1. **Ativar toggle:** operador edita config do agente → marca “Exigir aprovação antes de executar ações” → salva → novas interações passam a exigir aprovação para ações no escopo.
2. **Chat com toggle ativo (ação proposta):** agente/modelo propõe ação executável → API cria registro pendente → UI exibe proposta (comando/tool + contexto + motivo se houver) → usuário Aprovar → backend executa → resultado volta ao chat; ou Negar → fluxo continua com resultado “negado”.
3. **Falha de política:** se toggle ativo e o fluxo tentar executar ação sem aprovação, o backend deve **bloquear** e retornar erro/estado claro (nunca executar silenciosamente).

Estados de erro: aprovação expirada/inválida, ação já resolvida (409), toggle ativo mas feature desabilitada por env (mensagem clara), timeout de execução após aprovação.

## 5. Requisitos funcionais

- **RF-01:** O sistema DEVE persistir um booleano de “exigir aprovação para ações executáveis” na configuração do agente (campo versionado), com default **false** para agentes existentes salvo migração explícita.
- **RF-02:** A interface web DEVE exibir um toggle para esse campo na tela de criação/edição de configuração do agente (e/ou seção de configurações), com texto explicativo em pt-BR.
- **RF-03:** Quando o toggle estiver **true**, o backend DEVE impedir execução de qualquer ação executável no escopo do MVP (OS commands, chamadas MCP tools, ferramentas internas listadas) sem uma aprovação explícita registrada e válida para aquela proposta.
- **RF-04:** O fluxo DEVE suportar o conceito de **proposta/pendência de aprovação** vinculada a `conversationId` (e `agentId`, `messageId` quando aplicável), com estados no mínimo: `PENDING`, `APPROVED`, `DENIED`, `EXECUTED`, `FAILED` (alinhado ao modelo da spec 005 quando aplicável).
- **RF-05:** A API DEVE expor endpoints para listar pendências e para **aprovar/negar** propostas (estilo da spec 005: `GET/POST .../approve|deny` ou equivalente unificado), com validação de contexto e idempotência razoável.
- **RF-06:** O frontend DEVE exibir propostas pendentes no chat (card/área dedicada), mostrar detalhes da ação proposta (comando, nome da tool MCP, argumentos resumidos, ou descrição da ação interna), e permitir Aprovar/Negar com feedback de loading/estado.
- **RF-07:** Após aprovação, o backend DEVE executar a ação e persistir resultado (stdout/stderr truncados quando aplicável, exit code, erro, duração) e disponibilizar o resultado ao fluxo do chat (mensagem/tool result).
- **RF-08:** Após negação, o backend DEVE registrar a decisão e retornar ao fluxo do agente um resultado de “ação negada pelo usuário” (para que o modelo possa responder adequadamente).
- **RF-09:** O comportamento com toggle ativo DEVE ser aplicado em **todas as conversas** do agente.
- **RF-10:** Para **execuções agendadas/automáticas** futuras, o design DEVE prever que agentes com toggle ativo não executem ações sem aprovação; a política concreta (bloquear job, criar pendência e aguardar, notificar) deve ser definida no plano de implementação e documentada (pode ser “não suportado/erro” no MVP se não houver scheduler — declarar explicitamente).

## 6. Regras de negócio

- **RN-01:** Default do toggle é `false` (comportamento atual preservado) para não quebrar agentes existentes.
- **RN-02:** Aprovação é **por usuário/operador** no contexto atual (sem auth formal: registrar identificador genérico, ex. `local-operator`, como na spec 005, até existir autenticação).
- **RN-03:** Uma proposta `PENDING` só pode virar `APPROVED`/`DENIED` uma vez de forma definitiva (demais chamadas retornam estado atual ou `409 Conflict`).
- **RN-04:** Com toggle ativo, qualquer tentativa de executar ação do escopo sem aprovação deve falhar de forma segura (sem execução parcial não auditada).
- **RN-05:** Limites de tamanho/timeout/segurança já definidos na spec 005 para OS commands permanecem válidos; para MCP/tools internas, aplicar limites razoáveis (timeout, tamanho de argumentos/logs) definidos na implementação.
- **RN-06:** Dados sensíveis em comandos/args devem ser tratados com cautela (não logar em excesso); orientações na UI quando aplicável.

## 7. Modelo de dados

Implementado:

- **`AgentConfig`:** coluna dedicada `require_approval BOOLEAN NOT NULL DEFAULT false` (model Prisma `AgentConfig.requireApproval`), versionada junto da configuração.
- **`AgentActionApprovalRequest`** (nova tabela genérica para ações que não são OS):
  - `id`, `conversationId`, `agentId`, `messageId?`
  - `type`: `MCP_TOOL_CALL` | `INTERNAL_TOOL` | `AGENT_DELEGATION`
  - `payload` (JSON): detalhes da ação (serverId/toolName/args, tool/query, targetAgentId/message, etc.)
  - `status`: `PENDING` | `APPROVED` | `DENIED` | `EXECUTED` | `FAILED` | `CANCELED`
  - `requestedAt`, `decidedAt?`, `decidedBy?`, `result?` (JSON), `errorMessage?`, `durationMs?`
  - índices por `(conversationId, status)` e `(agentId, requestedAt)`
- **Comandos OS:** permanecem em `OsCommandApprovalRequest` (spec 005). A UI separa “comandos no SO” de “ações do agente”, evitando dois fluxos conflitantes para OS.
- Decisão registrada em [`../adrs/0006-agent-action-approvals.md`](../adrs/0006-agent-action-approvals.md).

## 8. Contratos/API

- Endpoints para aprovação (exemplo genérico):
  - `GET /conversations/:conversationId/action-approvals?status=PENDING` (ou manter separado por tipo no MVP)
  - `POST /conversations/:conversationId/action-approvals/:id/approve`
  - `POST /conversations/:conversationId/action-approvals/:id/deny` (body opcional `{ reason? }`)
- Respostas incluem `type`, `payload` (sanitizado/resumido), `status`, timestamps.
- Erros: `400` validação, `403` se feature desabilitada por env, `404` não encontrado, `409` estado inválido (já resolvido).
- SSE: estender eventos do chat para notificar `action_approval_pending` / `action_approval_resolved` (ou reutilizar padrão da spec 005).

## 9. Arquitetura e organização

- `apps/api`: camada `interface/application/domain/infrastructure` seguindo padrões existentes (ESM, imports `.js`). Módulo dedicado (ex.: `approval`/`agent-approvals`) ou extensão de `os-commands` + abstração comum — decidir no plano para evitar acoplamento.
- Integração no fluxo de chat/tools: antes de executar qualquer tool/classificada como executável com efeito, verificar `requireApproval` da config ativa do agente; se true, criar proposta pendente e pausar execução até aprovação (ou retornar evento de “aguardando aprovação”).
- `apps/web`: feature/área no chat para listar e agir em aprovações pendentes; formulário de config do agente com toggle e help text.
- Padrões: não duplicar lógica de segurança do SO (reusar regras da spec 005).

## 10. Requisitos não funcionais

- **Segurança:** nunca executar ação do escopo sem aprovação quando toggle ativo; logs de auditoria; limitar exposição de segredos em payloads/logs.
- **Performance:** listagem de pendências deve ser leve; evitar bloquear conexões SSE desnecessariamente.
- **Observabilidade:** logs estruturados para criação/aprovação/negação/execução/falha.
- **UX:** mensagens em pt-BR, estados claros (pendente, executando, aprovado, negado, erro).
- **Compatibilidade:** agentes sem o campo tratado como `false`.

## 11. Critérios de aceite

- **CA-01:** No console web, é possível ativar/desativar o toggle de aprovação obrigatória na configuração do agente e o valor é persistido.
- **CA-02:** Com toggle ativo e uma ação do escopo proposta (OS command, MCP tool call, ou tool interna elegível), a API **não executa** a ação até receber aprovação explícita via endpoint; a UI exibe a proposta pendente.
- **CA-03:** Usuário pode **Negar** uma proposta pendente; o sistema registra `DENIED` e o fluxo do chat recebe indicação de negação (sem execução).
- **CA-04:** Usuário pode **Aprovar** uma proposta pendente; o sistema executa a ação, registra resultado e exibe no chat.
- **CA-05:** Com toggle inativo, o comportamento permanece o de hoje (sem fluxo de aprovação obrigatório adicional para essas ações), salvo integrações já existentes (ex.: spec 005 pode continuar exigindo aprovação para OS se definido assim — documentar).
- **CA-06:** Tentativa de aprovar proposta já resolvida retorna `409` (ou equivalente) e não reexecuta.
- **CA-07:** Em execução agendada/automática (se implementada no escopo), agentes com toggle ativo não executam ações sem aprovação ou seguem política documentada (nenhuma execução silenciosa).

## 12. Testes e QA

- **API (unit/integration):** validação do toggle, criação de proposta pendente, bloqueio de execução sem aprovação, approve/deny, idempotência, integração com mocks de tools/MCP/OS executor.
- **Web:** testes de componente para toggle na config e para card de aprovação no chat (estados, ações).
- **E2E (opcional):** fluxo completo chat → proposta → aprovar/negar.
- Portões conforme `.docs/QA.md` (`lint`, `check-types`, testes afetados, build).

## 13. Riscos e dependências

- **Complexidade do “plan mode”:** definir se é por ação ou por plano agregado exige decisões de UX/arquitetura (registrar em Q&As/plano).
- **Cobertura de tools internas:** lista de tools executáveis pode mudar; exigir inventário atualizado no plano.
- **Duplicação com spec 005:** integração cuidadosa para não ter dois fluxos conflitantes para OS commands.
- **Execuções agendadas:** podem não existir ainda; spec deve deixar contrato claro (MVP pode marcar como “não aplicável até scheduler existir”, mas requisito está declarado).
- **Performance/UX:** muitas propostas podem poluir o chat; considerar agrupamento futuro.

## 14. Decisões e Q&As (entrevista)

- **Q:** Escopo do “não executar nada sem aprovação”? **A:** Ações executáveis **OS commands (a), chamadas MCP tools (b) e ferramentas internas como web search (c)**. (MVP implementa conforme inventário.)
- **Q:** Modelo parecido com plan mode? **A:** Sim — proposta/plano aprovado antes de executar (detalhe de granularidade: por ação vs plano agregado definido no plano de implementação).
- **Q:** Onde fica o toggle? **A:** Na configuração do agente; aplica-se a **todas as conversas**.
- **Q:** Também execuções agendadas/automáticas? **A:** Sim, deve ser considerado no design; política concreta definida na implementação (pode haver limitação no MVP se scheduler não existir).
- **Q:** MVP prioritário? **A:** Execução no SO e cobrir MCPs/tools (conforme (a),(b),(c)).

## 15. Referências

- `.docs/ARCHITECTURE.md` (chat, MCP, limites)
- `.specs/005-os-command-execution-with-approval.md` (aprovação de comandos OS)
- `.specs/mcp-servers-config.md` (contexto MCP)
- `apps/api/src/chat/*` (fluxo de chat e tools)
- `apps/api/src/os-commands/*` (se existir) / spec 005
- `.docs/RULES.md`, `.docs/QA.md`

## 16. Implementação (2026-11-30)

- **Banco:** `require_approval` em `agents_configs`; enums `AgentActionApprovalType`/`AgentActionApprovalStatus`; model/tabela `agent_action_approval_requests`; migração `20261130120000_add_agent_action_approvals`.
- **API:** módulo `src/agent-approvals` com `AgentApprovalsService`, controller, `DelegationExecutorRegistry`; `app.module.ts` e `ChatModule` registram o módulo.
- **Gating:** `ChatModelInput.requireApproval`/`approvalAgentId`; `StreamChatMessageUseCase` propaga a config ativa; `LangChainOllamaChatModel` propõe aprovação para `web_search_google` (`INTERNAL_TOOL`), `call_mcp_tool` (`MCP_TOOL_CALL`) e `delegate_to_agent` (`AGENT_DELEGATION`); `request_os_command` mantém o fluxo da spec 005.
- **Pós-aprovação:** executa, persiste resultado/erro/duração e exibe no card; sem retomada automática do modelo.
- **Delegação aprovada:** executada pelo registry registrado no modelo, com `approvalAgentId` do agente de origem.
- **Web:** toggle no formulário de config; exibição no resumo/histórico; seção de ações pendentes e resultado da última aprovação no chat; aviso quando o modo está ativo; tipos/API/helpers e handlers MSW.
- **Automação futura:** helper `automationRequiresApproval` documenta o contrato; não há scheduler real nesta entrega.
- **QA:** `lint`, `check-types`, `format`, testes da API (incluindo `agent-approvals.service.spec.ts`) e testes web (formulário, helpers e API de aprovações).
