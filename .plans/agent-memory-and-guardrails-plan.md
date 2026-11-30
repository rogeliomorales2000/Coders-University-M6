# Plano — 008: Memória e guardrails para especialização de agentes

**Spec:** `./.specs/agent-memory-and-guardrails.md` (aprovada)  
**Data:** 2026-11-27

## Objetivo

Implementar MVP: guardrails no prompt, memória hard (resumos persistidos) e uso explícito de memória soft (histórico da conversa), com API interna mínima.

## Passos

### 1) Modelo de dados (Prisma)

- Adicionar tabela `agent_memories` (Opção A da spec): `id`, `agent_id`, `conversation_id` (nullable), `kind` (`SUMMARY`), `content`, `source`, `created_at`. Índices `(agent_id, created_at DESC)`, FK cascade para agent, SET NULL para conversation.
- Gerar migração e rodar `prisma generate`.

### 2) Domínio e persistência (API)

- Criar módulo/feature `agent-memories` (ou dentro de `agents`/`chat`) com repositório Prisma, use cases: criar resumo, listar resumos por agente (limit).
- Validar tamanho de `content` (ex.: max 4000 chars).

### 3) API HTTP (interna)

- `POST /agents/:id/memories` (body `{ content, conversationId?, source? }`)
- `GET /agents/:id/memories?limit=10`
- Integrar com `DomainExceptionFilter` e validação (Zod/Standard Schema conforme padrão do repo).

### 4) Montagem do prompt no chat

- Em `StreamChatMessageUseCase` (ou serviço dedicado), antes de chamar o modelo:
  - construir bloco de **guardrails** (texto fixo + instrução de responder só pelo escopo das `instructions`).
  - buscar até 3 resumos hard mais recentes do agente, truncar total ~2000 chars, montar seção “Memória (resumos anteriores)”.
  - manter **memória soft** = histórico da conversa atual (já existe) com `MAX_CONTEXT_MESSAGES`.
- Injetar tudo no `instructions`/system message de forma clara (ou concatenar ao system). Documentar ordem.

### 5) Testes

- Unit: montagem do prompt (com/sem memórias, truncamento, guardrails presentes).
- E2E ou integração mínima: criar memória via API e verificar injeção em chat (pode usar adapter fake).

### 6) Docs

- Atualizar `apps/api/AGENTS.md` ou `ARCHITECTURE.md` com menção a memórias/guardrails (se aplicável).

## Critérios de aceite (alinhados à spec)

- CA-01 a CA-06 da spec 008.

## Riscos

- Mudança no formato do system prompt pode afetar comportamento de modelos; testar manualmente.
- Geração automática de resumos adiada para depois (MVP manual).
