# Plano — personal-ai-agent

## Problema

Criar agente pessoal fixo (`personal-ai`) com chat texto/áudio, memória por usuário, SQL (incl. DDL com confirmação), web fetch e RAG base, em `/personal-ai` com UI distinta.

## Abordagem (MVP implementado)

- **DB (Prisma):** adicionar `userId` opcional/scope em `conversations` e `agent_memories` (uso do personal-ai), tabelas `personal_sql_audit_logs` e `personal_audio_assets`; migration aditiva.
- **API (`apps/api/src/personal-ai/`)**: módulo dedicado com ports/adapters.
  - Conversas/mensagens por usuário autenticado (reuso de padrão SSE).
  - STT/TTS por ports locais (adapter HTTP/command configurável por env + adapter fake para testes/dev fallback).
  - SQL executor com política (allowlist de operações, denylist de objetos sensíveis, timeout/limite, auditoria, confirmação para DDL/destrutivo).
  - Web fetch com guardrails SSRF/timeout/tamanho.
  - Memória por usuário (reuso `agent_memories` com `userId`).
  - Orquestrador personal-ai: contexto fixo + memórias + histórico + tool loop simples.
- **Web (`apps/web/src/features/personal-ai`)**: rota `/personal-ai` fora do `AppShell`, UI distinta, chat texto streaming, gravação áudio, reprodução áudio.

## Passos

1. Schema Prisma + migration + generate.
2. Módulo backend personal-ai (domain/app/infra/http).
3. Registrar módulo no AppModule.
4. Frontend feature + rota + API client.
5. Testes mínimos (policy SQL, schema, isolamento básico).
6. QA gates + ADR + commit/push.

## Critérios de aceite

Mapeados para CA-01..CA-15 da spec (MVP com guardrails).

## Q&As

- DDL permitido (confirmado). Guardrails + confirmação explícita.
- STT/TTS local no backend (confirmado). Adapter por env; fallback/fake quando não configurado.
- Texto->texto streaming; áudio->áudio (confirmado).
- Memória automática best-effort por usuário (default confirmado).
- Postgres MVP; Pinecone fase 2.
