# Plano — Visualização 3D de agentes com telemetria em tempo real

## Problema

Operadores não têm visão espacial consolidada do estado dos agentes em tempo real. O console atual exige abrir detalhes/chat e não reflete eventos (chat em andamento, aprovações pendentes, erros) de forma unificada. É necessário uma cena 3D (`/agents/3d`) alimentada por telemetria (snapshot REST + WebSocket) com persistência e fallback 2D.

## Abordagem (alto nível)

1. **API (NestJS 12, ESM)**: criar módulo `telemetry` com modelo Prisma `agent_telemetry_events`, repositório, `AgentTelemetryService` (emit best-effort + broadcast WS), gateway `ws` em `/ws/telemetry` com autenticação por cookie JWT (close `4401`), controller `GET /agents/telemetry/snapshot`. Instrumentar `agents`, `chat`, `agent-approvals`, `os-commands` para emitir eventos v1. Rotina de retenção (`AGENT_TELEMETRY_RETENTION_DAYS`, default 7).
2. **Web (React + Vite)**: rota `/agents/3d`, sidebar link, feature `telemetry-3d` com cliente WS (reconexão + refetch snapshot), componentes R3F + drei (orbes, labels, painel), fallback 2D, simulador em modo mock. Instalar dependências 3D no frontend e WS no backend conforme necessário.
3. **Testes e QA**: unit tests para serviço de telemetria e mapeamento de estado; manter padrões do repo (Vitest). Executar `lint`, `check-types`, `format`, testes afetados, `build` conforme `QA.md`.

## Passos de implementação (sugeridos)

### Backend

- [ ] Adicionar dependências `@nestjs/websockets`, `ws`, `@types/ws` em `apps/api` (verificar compatibilidade Nest 12). Configurar adapter `ws` se necessário.
- [ ] Prisma: criar migration para `agent_telemetry_events` (campos/índices da spec). Rodar `prisma generate`/migrate conforme fluxo local.
- [ ] Criar módulo `telemetry` (domain/application/infrastructure/interface). Implementar `AgentTelemetryRepository` (Prisma), `AgentTelemetryService.emit()` (sanitize + persist + publish), cálculo de estado para snapshot (RN-01).
- [ ] Implementar `GET /agents/telemetry/snapshot` (controller) retornando `TelemetryAgentSnapshot[]`.
- [ ] Implementar `TelemetryGateway` (WebSocket) em `/ws/telemetry`: valida cookie JWT (`JwtService`), rejeita com `4401`; gerencia clientes por agente (broadcast). Mensagens `telemetry.event` e `telemetry.snapshot_required`.
- [ ] Instrumentar: `agents` use-cases (create/update/delete/config activate/status change context), `chat` use-case/registry (started/completed/failed), `agent-approvals` service (requested/approved/denied), `os-commands` service (requested/approved/denied). Best-effort, log em falha.
- [ ] Rotina de retenção: limpeza periódica usando `AGENT_TELEMETRY_RETENTION_DAYS` (default 7); documentar env.
- [ ] Ajustar CORS/proxy se WS precisar (documentar em `DEVELOPMENT.md`).

### Frontend

- [ ] Instalar deps: `three`, `@react-three/fiber`, `@react-three/drei` em `apps/web`.
- [ ] Criar `src/features/telemetry-3d/` (tipos, api snapshot, hook WS com reconexão, store de estado, componentes Scene/Orb/Panel/Fallback2D, simulador mock).
- [ ] Rota `agents-3d-page.tsx` + registro em `router.tsx`; link “Visualização 3D” em `sidebar.tsx`.
- [ ] Implementar layout determinístico (ACTIVE centro/anel, INACTIVE periferia), cores por estado, painel com últimos 10 eventos e link para detalhe.
- [ ] Fallback 2D quando `canvas`/WebGL indisponível.
- [ ] Modo mock: `VITE_API_MODE=mock` usa simulador (sem chamar WS real obrigatório).
- [ ] Atualizar `apps/web/.env.example`/docs se houver novas vars (provavelmente não).

### Docs

- [ ] Atualizar `.docs/DEVELOPMENT.md`: `AGENT_TELEMETRY_RETENTION_DAYS`, endpoint/path WS, notas de CORS/proxy em dev.

## Critérios de aceite (do spec)

- CA-01..CA-10 conforme `.specs/visualizacao-3d-agentes-telemetria.md` (snapshot+layout, WS 4401, eventos chat/approvals refletidos, painel completo, fallback 2D, mock funcional, persistência+retenção, QA gates verdes).

## Q&As (da entrevista/feature-concept)

- Escopo sem executor real; contrato preparado.
- “Reasoning” = instruções/descrição (resumo), não raciocínio do modelo.
- WS nativo `ws`, auth cookie JWT, close `4401`, reconectar + refetch snapshot.
- R3F + drei, orbes+labels, layout determinístico, até ~200 agentes alvo.
- Histórico híbrido, retenção default 7 dias (env configurável).
- Eventos v1 sem deltas throttled; estados: inactive/idle/running/waiting_approval/error.
- Mock simulado; fallback 2D obrigatório.

## Notas/risco

- Verificar compatibilidade de `@nestjs/websockets` com Nest 12 antes de instalar.
- RN-01 exige heurística: usar `ConversationStreamRegistry` (memória) + contagens de aprovações PENDING no snapshot para estado inicial.
- Evitar vazar segredos em payloads de telemetria (sanitizar).
