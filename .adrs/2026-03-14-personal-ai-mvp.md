# ADR: Personal AI (MVP) — módulo dedicado com STT/TTS local por adaptador

- Status: aceito
- Data: 2026-03-14

## Contexto

A spec `.specs/personal-ai-agent.md` pede um agente pessoal fixo (`personal-ai`) com chat texto+áudio, memória por usuário, SQL (incluindo DDL com confirmação), web fetch e RAG base, exposto em `/personal-ai` com UI distinta.

O codebase atual já possui chat por agente (`/agents/:agentId/conversations`) com SSE e `ChatModelPort` (LangChain/Ollama), mas sem escopo por usuário nas conversas e sem pipeline de áudio.

## Decisão

- Criar módulo dedicado `apps/api/src/personal-ai` (controller+service+policy) em vez de acoplar no chat global existente, para isolar regras do agente fixo e evitar regressão no chat de agentes.
- Persistir escopo por usuário adicionando `user_id` nullable em `conversations` e `agent_memories` (aditivo) e novas tabelas `personal_sql_audit_logs` e `personal_audio_assets`.
- STT/TTS locais no backend por adaptador configurável por env (`PERSONAL_AI_STT_URL`/`PERSONAL_AI_STT_CMD` e `PERSONAL_AI_TTS_URL`/`PERSONAL_AI_TTS_CMD`), sem dependência cloud obrigatória; erro claro quando não configurado.
- SQL executado via Prisma `$queryRawUnsafe` com política pura (`sql-policy.ts`): bloqueio de statements múltiplos/objetos sensíveis, classificação SELECT/DML/DDL, e confirmação explícita para DDL/destrutivo antes da execução; auditoria em `personal_sql_audit_logs`.
- Frontend em rota dedicada `/personal-ai` fora do `AppShell`, com UI própria (texto streaming SSE + gravação/áudio).
- Memória automática best-effort por turno (resumo curto) por usuário/agente.

## Consequências

- MVP funcional ponta a ponta depende de Ollama para texto e de STT/TTS local configurado para áudio.
- SQL "qualquer" fica limitado por guardrails de segurança/isolamento (sem múltiplos statements, sem tabelas sensíveis) e confirmação para operações perigosas.
- RAG vetorial completo e integração Pinecone ficam para fase 2; base preparada por memória persistida e ponto único de contexto.
- Shared files (`app.module.ts`, `router.tsx`, `schema.prisma`) tinham alterações locais pré-existentes no worktree; commit automático amplo não foi executado para não capturar mudanças alheias.
