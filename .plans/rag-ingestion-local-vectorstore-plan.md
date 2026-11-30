# Plano — 009: Ingestão de dados e RAG com vetor store local (Docker)

**Spec:** `./.specs/rag-ingestion-local-vectorstore.md` (aprovada)  
**Data:** 2026-11-27

## Objetivo

Implementar MVP de ingestão (texto/arquivos) com parsing/chunking/embeddings, armazenamento em Qdrant + metadados no Postgres, página web `/rag`, e retrieval automático no chat (escopo global).

## Fases

### Fase 1 — Infra e configuração

- Adicionar serviço `qdrant` em `compose.yaml` (volume, porta 6333).
- Atualizar `apps/api/.env.example` e docs: `QDRANT_URL`, variáveis de embeddings (ex.: modelo Ollama), limites opcionais (`RAG_MAX_FILE_MB`, `RAG_MAX_FILES`).
- Documentar em `.docs/DEVELOPMENT.md` (ou nota em ARCHITECTURE) como subir Qdrant.

### Fase 2 — Modelo de dados (API)

- Prisma: migration com `rag_documents` e `rag_chunks` conforme spec (enums/status).
- Gerar client.

### Fase 3 — Backend RAG (núcleo)

- Módulo `rag` (camadas): `EmbeddingPort`, adapter inicial (Ollama embeddings ou implementação simples configurável).
- Chunking (tamanho/overlap razoáveis, configuráveis).
- Parsing: `.txt/.md` diretos; PDF/DOCX com libs (ex.: `pdf-parse`, `mammoth`) — adicionar dependências.
- Cliente Qdrant (upsert + search por vetor).
- Endpoints: `POST /rag/ingest/text`, `POST /rag/ingest/files`, opcional `GET /rag/documents`.
- Tratamento de erros (400/415/422/503) e logs.

### Fase 4 — Integração RAG no chat

- No `StreamChatMessageUseCase` (ou serviço), antes de montar prompt: gerar embedding da mensagem do usuário, buscar top-k no Qdrant, injetar trechos em seção “Contexto RAG (recuperado)” com limite de tamanho; fallback silencioso se Qdrant/embedding falhar (log + seguir sem RAG).

### Fase 5 — Frontend (web)

- Feature `features/rag`: API client, hooks, schemas Zod.
- Página `/rag`: formulário de texto + upload de arquivos, lista/feedback de resultados, estados loading/erro.
- Rota + link no menu lateral (shell). MSW handlers para endpoints RAG.

### Fase 6 — Testes e QA

- Testes unitários API (validação, chunking, parsing com fixtures, montagem de contexto RAG).
- Testes web de componente + MSW.
- Rodar portões: `lint`, `check-types`, testes afetados, `build`.
- QA manual documentado no relatório.

## Critérios de aceite (resumo)

- CA-01..CA-07 da spec 009.

## Riscos

- Qualidade de parsing DOC/DOCX/PDF; mitigar com mensagens claras e limites.
- Latência de embeddings; limitar top-k e tamanho de chunks.
- Dependência do Qdrant local; fallback no chat documentado.
