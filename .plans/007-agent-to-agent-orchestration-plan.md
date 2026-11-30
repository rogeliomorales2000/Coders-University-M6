# Plano — 007: Conversas entre agentes (MVP incremental)

**Spec:** `./.specs/007-agent-to-agent-orchestration-mcp.md` (aprovada)  
**Data:** 2026-11-27

## Objetivo do plano

Entregar um MVP incremental que avance em direção à spec 007, priorizando o que é viável no backend atual e explicitando dependências externas (cliente local para execução SO).

## Fases

### Fase A — Orquestração multi-agente no backend (viável agora)

- Definir contrato interno: um “orquestrador” (agente escolhido ou modo especial) pode invocar outros agentes por `agentId` (chamada interna, reutilizando lógica de chat/modelo) com limite de hops/turnos e timeout.
- Implementar loop controlado (máx. N iterações, detecção simples de repetição A→B→A) no servidor.
- Persistir/registrar participação (mínimo: logs estruturados; opcional: tabela de runs no futuro).
- Expor ao usuário a **resposta final** no mesmo fluxo de chat (ex.: o agente “raiz” compõe a resposta final após delegações).
- **Limites padrão sugeridos (configuráveis):** maxHops=5, timeoutTotalMs=120000.

**Critério de pronto (A):** usuário pede no chat de um agente e recebe resposta final que incorporou saída de >=1 outro agente, com limites aplicados.

### Fase B — Aprovação no chat integrada ao fluxo multi-agente (viável agora, parcial)

- Reutilizar padrão existente de “pausa por aprovação” (hoje OS commands têm UI de aprovação). Estender para eventos do fluxo multi-agente: quando qualquer agente no fluxo exigir aprovação, emitir evento no stream/SSE e pausar até resposta do usuário.
- Definir formato de solicitação de aprovação genérica (ação, motivo, agente origem).

**Critério de pronto (B):** em um passo do fluxo multi-agente, o chat exibe pedido de aprovação e só continua após resposta do usuário.

### Fase C — MCPs sob orquestração dos agentes (parcialmente viável)

- Já existem tools `list_mcp_servers`, `list_mcp_server_tools`, `call_mcp_tool` no loop do chat. Garantir que agentes em subfluxos (delegados) também possam usar essas tools conforme contexto.
- Política MVP: “MCPs configurados acessíveis” (com ressalva de risco documentada na spec). Allowlist por agente fica como evolução.

### Fase D — Execução de comandos SO no **cliente do usuário** (bloqueio externo)

- Não implementável só no backend atual. Exige: componente cliente (app/daemon) que recebe solicitações do backend, executa localmente com confirmação, e retorna resultado.
- Ações imediatas: documentar decisão, marcar spec 005 como legado para este fluxo, criar spec/issue separada para canal cliente (protocolo, emparelhamento, segurança).

## Ordem sugerida de execução

1. Fase A (núcleo multi-agente)
2. Fase B (aprovações no fluxo)
3. Fase C (hardening de MCP no fluxo)
4. Fase D (planejamento/poC cliente separado)

## Riscos

- Complexidade do loop e prevenção de loops/custos.
- Diferença entre “orquestração determinística no backend” vs “agentes se chamando via tool do modelo” (escolha de design afeta robustez).
- Fase D depende de produto/cliente fora do escopo atual do repo web+api.

## Fora deste plano (explícito)

- UI completa de visualização do grafo de conversas entre agentes.
- Agentes iniciando conversas automaticamente (sem disparo do usuário).
