---
title: Agente pessoal (Personal AI)
status: aprovada
created: 2026-03-14
updated: 2026-03-14
owner: usuário (pedido via chat)
type: feature
---

# Agente pessoal (Personal AI)

## 1. Contexto e problema

O produto hoje permite criar e conversar com agentes customizados (CRUD em `apps/api/src/agents`, chat em `apps/api/src/chat`, UI em `apps/web/src/features/agents` e `/chat`). Esses agentes são configuráveis pelo usuário e seguem o modelo genérico da plataforma.

Falta um **agente pessoal fixo**, com identidade própria e lógica controlada no backend, voltado à assistência pessoal do usuário autenticado. O pedido inclui: acesso ao banco da aplicação para consulta e execução de SQL (incluindo DDL, confirmado), aprendizado contínuo com o uso (memória), capacidade de chunking/recuperação de conhecimento (RAG) e busca web, além de uma experiência de chat dedicada em `/personal-ai` com UI distinta da plataforma.

Também é requisito suportar **entrada por áudio (microfone)** e **saída em áudio** quando a interação iniciar por áudio; STT e TTS devem rodar no backend (local).

**Estado atual (evidências):** existem `conversations/messages` (sem `userId`), `agent_memories` (escopo por agente/conversa, sem `userId`), `rag_documents/rag_chunks` (sem `userId`/escopo de usuário), fluxo de aprovação para comandos/ações (`os_command_approval_requests`, `agent_action_approval_requests`), chat SSE e `/chat` fora do `AppShell`. Não existem: Pinecone, pgvector, STT/TTS, tool SQL do personal-ai, rota `/personal-ai`.

## 2. Objetivo

Entregar um agente pessoal fixo, acessível em `/personal-ai`, que converse por texto (streaming) e por áudio (STT/TTS no backend local), com memória persistente por usuário e ferramentas controladas (SQL no banco da app, incluindo DDL sob guardrails/confirmação, recuperação de conhecimento e fetch web), mantendo isolamento por usuário, auditoria e proteção de dados sensíveis.

Sucesso mínimo (MVP): usuário autenticado acessa `/personal-ai`, conversa por texto com streaming; grava áudio e recebe transcrição + resposta em áudio; consulta dados via SQL; e o agente recupera memória salva de interação anterior do mesmo usuário.

## 3. Escopo

### 3.1 Inclui

- Agente fixo do sistema `personal-ai` (identidade/slug estável) com regras/instruções/orquestração no código do backend (não editável pelo CRUD de agentes).
- Acesso apenas para usuário autenticado; histórico, memórias, conhecimento e auditoria do personal-ai **isolados por `userId`**.
- Rota web `/personal-ai` fora do `AppShell`, com tema visual distinto da plataforma (produto separado), reutilizando mecânica de chat (lista/estado de conversa, thread, envio, streaming, erros).
- Chat por texto com resposta em streaming SSE (padrão `start/delta/done/error`).
- Entrada por microfone: gravação no browser (`MediaRecorder`), upload para backend, STT no backend, texto transcrito usado como mensagem do usuário.
- Saída em áudio quando a entrada for por áudio: backend gera TTS local e frontend reproduz áudio; resposta textual/transcrição fica registrada para histórico/acessibilidade.
- STT/TTS locais (self-hosted) no backend, atrás de ports/adapters configuráveis por env (engine concreta definida na implementação; testes com adapters fake).
- Memória persistente por usuário: salvar/recuperar preferências, resumos e padrões relevantes.
- Tool interna de SQL no Postgres da app (`DATABASE_URL`) com suporte a `SELECT`, DML e DDL (incluindo criação de tabelas), com guardrails, auditoria e confirmação explícita para operações destrutivas/DDL.
- Tool interna de busca web via `fetch` (`http/https`) com guardrails (timeout, limite de bytes, SSRF guard básico).
- Chunking/indexação/recuperação de conhecimento no Postgres no MVP (reuso/extensão de `rag_*` ou tabela equivalente com escopo de usuário), para conteúdo explicitamente salvo pelo fluxo do personal-ai.
- Observabilidade/auditoria mínima de ferramentas (SQL/web/STT/TTS/memória/RAG) sem expor segredos.

### 3.2 Não inclui

- Acesso a bancos externos (somente Postgres da app).
- Bypass de autenticação ou acesso cross-user.
- Exposição em claro de segredos (`users.password_hash`, `api_keys.key_hash`, `mcp_servers.credentials_ciphertext`, tokens).
- Pinecone/vector DB externo no MVP (fase 2).
- Edição do agente personal-ai pelo CRUD de agentes.
- Execução autônoma agendada/cron.
- Compartilhamento entre usuários.
- Botão "ouvir" para respostas originadas por texto no MVP.
- App mobile nativo.
- Fine-tuning de modelo (aprendizado = memória/recuperação).

## 4. Personas e fluxos principais

### Persona
- **Usuário autenticado (dono)**: usa seu assistente pessoal privado para consultar dados, executar SQL, registrar contexto e interagir por texto/voz.

### Fluxo A — texto (streaming)
1. Usuário autenticado abre `/personal-ai`.
2. Front lista conversas do usuário e carrega a conversa selecionada (ou cria nova).
3. Usuário envia texto.
4. Backend valida auth, persiste mensagem `USER`, monta contexto (instruções fixas + memórias do usuário + histórico recente + conhecimento recuperado quando houver).
5. Backend executa tools quando necessário (SQL/web/RAG/memória), com auditoria/guardrails.
6. Resposta `ASSISTANT` é streamada por SSE e persistida ao final (`COMPLETE`/`FAILED`).
7. Pós-turno (best-effort): sistema salva memória/resumo relevante do turno.

### Fluxo B — áudio (STT → agente → TTS)
1. Usuário clica em gravar; front pede permissão de microfone e grava.
2. Usuário para gravação; front envia `multipart/form-data` ao backend.
3. Backend valida MIME/tamanho/duração, salva temporariamente, transcreve (STT local), retorna/aproveita transcrição.
4. Transcrição entra no mesmo pipeline do Fluxo A.
5. Como input foi áudio, backend gera TTS local da resposta final.
6. Front recebe referência/bytes de áudio e reproduz; mostra transcrição/texto no histórico.

### Fluxo C — SQL com confirmação (DDL/destrutivo)
1. Usuário pede operação SQL (ex.: criar tabela).
2. Agente prepara SQL e backend classifica operação.
3. Se destrutiva/DDL (RN-06), backend cria solicitação pendente e retorna evento/estado de confirmação.
4. UI exibe confirmação explícita (Aprovar/Cancelar) com SQL resumido.
5. Ao aprovar, backend executa SQL, registra auditoria e retorna resultado; ao cancelar, registra cancelamento.

### Estados/erros
- Não autenticado: 401 (ou redirect no front, padrão app).
- Sem suporte a microfone/MediaRecorder: UI desabilita gravação e mantém texto.
- Áudio inválido/grande: 400/413/415 com mensagem acionável.
- STT/TTS indisponível: erro de etapa, histórico preservado.
- SQL bloqueado/erro/timeout: erro tratado + auditoria.
- Stream interrompido: mantém conteúdo parcial marcado como falha/interrompido (padrão chat).

## 5. Requisitos funcionais

- **RF-01** — Agente fixo `personal-ai` com identidade estável e lógica no backend, fora do CRUD comum.
- **RF-02** — Endpoints autenticados de conversa do personal-ai: criar/listar conversas e listar mensagens (escopo por usuário).
- **RF-03** — Envio de mensagem de texto com resposta SSE (`start`, `delta`, `done`, `error`).
- **RF-04** — UI `/personal-ai` fora do `AppShell`, tema visual distinto, com histórico de conversas, thread, composer, estados vazio/loading/erro.
- **RF-05** — Gravação de áudio no front e upload para backend; STT local no backend retorna transcrição (`text`) + metadados (`mimeType`, `sizeBytes`, `durationMs` quando disponível).
- **RF-06** — Para input de áudio, gerar TTS local no backend e disponibilizar áudio da resposta ao front (bytes/stream ou URL interna autenticada; decisão final no plano).
- **RF-07** — Para input de texto, responder por texto streaming; não gerar TTS no MVP.
- **RF-08** — Persistir e recuperar memórias por usuário (preferências/resumos/padrões) no contexto do agente.
- **RF-09** — Executar SQL no Postgres da app (`SELECT`/DML/DDL permitido) com guardrails, classificação de risco, auditoria e confirmação para DDL/destrutivos.
- **RF-10** — Executar web fetch (`http/https`) com timeout, limite de bytes, validação de URL e proteção SSRF básica.
- **RF-11** — Chunking/indexação/recuperação de conhecimento no Postgres (MVP), escopado por usuário, com metadados de origem.
- **RF-12** — Registrar auditoria de tool calls (tipo, usuário, status, duração, resumo seguro da ação/SQL).
- **RF-13** — Expor saúde/configuração mínima de providers locais STT/TTS por env (erros claros quando ausentes).

## 6. Regras de negócio

- **RN-01** — `personal-ai` é fixo: não criar/duplicar/editar/excluir via CRUD de agentes.
- **RN-02** — Toda operação exige autenticação; filtro por `userId` em conversas/mensagens/memórias/conhecimento/auditorias.
- **RN-03** — Modalidade MVP: input texto => texto streaming; input áudio => resposta em áudio (com texto/transcrição no histórico).
- **RN-04** — STT/TTS rodam no backend local; front apenas captura/encoda áudio e reproduz resultado.
- **RN-05** — SQL permitido (confirmado) inclui DDL/DML/SELECT, mas com guardrails: parser/classificação, timeout, limite de linhas/bytes retornados, auditoria obrigatória, bloqueio de objetos sensíveis (`users`, `api_keys`, `mcp_servers`, tabelas de auth/segredos; lista final no plano).
- **RN-06** — DDL e operações destrutivas (`DROP`, `TRUNCATE`, `ALTER` destrutivo, `DELETE`/`UPDATE` sem `WHERE`, ou regra equivalente definida no plano) exigem confirmação explícita antes de executar.
- **RN-07** — Sem confirmação válida, operação RN-06 não executa (retorna estado pendente/erro de confirmação).
- **RN-08** — Web fetch: apenas `http/https`, timeout, limite de resposta, content-type texto/HTML/JSON permitido; bloquear localhost/IPS privados/link-local quando configurado (default seguro).
- **RN-09** — Aprendizado = memória recuperável (não fine-tuning). Memória tem `userId`, `source`, `kind`, `content`, timestamps.
- **RN-10** — Auto-memória best-effort: após turno concluído, salvar resumo/preferência útil; nunca salvar segredos detectados por heurística.
- **RN-11** — Falhas de tools não derrubam o servidor; retornam erro controlado e auditado.
- **RN-12** — Áudio temporário: armazenar só o necessário para processamento/entrega; limpar por TTL/job.

## 7. Modelo de dados

> Modelo alvo (a confirmar no plano). Mudanças devem ser aditivas.

- **Reuso/ajuste provável**:
  - `users` — dono.
  - `conversations/messages` — podem ganhar `user_id`/`scope_type`/`scope_key` para suportar personal-ai por usuário sem quebrar chat de agentes. (decisão de plano)
  - `agent_memories` — pode ganhar `user_id` e `scope`; alternativamente criar `personal_memories`.
  - `rag_documents/rag_chunks` — pode ganhar `user_id`/origem/escopo; alternativamente criar tabelas `personal_*`.
- **Novas tabelas prováveis**:
  - `personal_sql_audit_logs` (`id`, `user_id`, `conversation_id?`, `message_id?`, `sql_text`/`sql_hash`, `operation_type`, `risk_level`, `requires_confirmation`, `confirmed_at?`, `status`, `error_message?`, `duration_ms`, `created_at`).
  - `personal_audio_assets` (`id`, `user_id`, `conversation_id?`, `message_id?`, `direction` input/output, `mime_type`, `size_bytes`, `duration_ms?`, `storage_ref`, `expires_at?`, `created_at`).
- **Índices/constraints**: por `user_id + created_at`, `conversation_id`, `status`; FKs com cascade coerente.
- **Migração**: aditiva; sem backfill obrigatório.

## 8. Contratos/API

> Contratos alvo (detalhar no plano). Erros seguem formato atual da API.

- `GET /personal-ai/conversations` — lista conversas do usuário.
- `POST /personal-ai/conversations` — cria conversa.
- `GET /personal-ai/conversations/:id/messages` — lista mensagens.
- `POST /personal-ai/conversations/:id/messages` — body `{ content }`; resposta SSE (`start/delta/done/error`).
- `POST /personal-ai/audio/transcriptions` — multipart `file`; retorna `{ text, mimeType, sizeBytes, durationMs? }`.
- `POST /personal-ai/conversations/:id/messages/audio` — multipart `file`; executa STT + resposta + TTS (para input de áudio). Resposta alvo: `{ messageId, transcription, assistantText, audio: { mimeType, url|base64, durationMs? } }` (forma final no plano).
- `POST /personal-ai/sql/confirmations/:id/approve|cancel` — confirma/cancela SQL pendente (se usado fluxo assíncrono de confirmação).

**Erros:** 400 validação, 401 não autenticado, 403 proibido/política, 404 não encontrado, 409 confirmação pendente/estado inválido, 413 arquivo grande, 415 mídia inválida, 422 SQL bloqueado por política, 500 erro interno.

## 9. Arquitetura e organização

- **Backend (`apps/api/src/personal-ai/`)**: camadas `interface/http`, `application/use-cases`, `domain` (ports/entities/policies), `infrastructure` (prisma, stt, tts, sql, fetch, rag, memory).
- **Integração**: registrar `PersonalAiModule` no `AppModule`; proteger rotas com auth existente.
- **Ports**: `PersonalAiConversationRepository`, `PersonalMemoryRepository`, `PersonalKnowledgeRepository`, `SpeechToTextPort`, `TextToSpeechPort`, `PersonalSqlExecutorPort`, `WebFetchPort`, `PersonalAiAuditRepository` (nomes finais no plano).
- **Reuso**: padrões de chat/SSE, `DomainExceptionFilter`, validação Zod/StandardSchema, PrismaService.
- **Frontend (`apps/web/src/features/personal-ai/`)**: `api/`, `hooks/`, `ui/`, `types.ts`; rota `routes/personal-ai-page.tsx`; rota no `router.tsx` fora do `AppShell`.
- **UI**: tema distinto (paleta/tipografia/layout próprios da feature), acessível, responsivo.

## 10. Requisitos não funcionais

- **Segurança**: auth obrigatória; isolamento por usuário; SQL com política + confirmação para DDL/destrutivo + auditoria; SSRF guard no fetch; sem segredos em logs/respostas.
- **Privacidade**: áudio e transcrições tratados como dados do usuário; retenção mínima.
- **Performance**: streaming de texto; timeouts (STT/TTS/SQL/fetch); limites de upload/contexto/resultado.
- **Observabilidade**: logs estruturados por etapa com `userId`/`conversationId`/duração/status (sem conteúdo sensível).
- **Acessibilidade**: controles de gravação com label/aria/estado, foco visível, mensagens de erro claras, texto visível junto ao áudio.
- **Compatibilidade**: fallback para texto quando MediaRecorder/áudio indisponível.

## 11. Critérios de aceite

- **CA-01** — `/personal-ai` abre para usuário autenticado com UI distinta e controles de texto + gravação.
- **CA-02** — Usuário não autenticado recebe 401/redirect; sem vazamento de dados.
- **CA-03** — Mensagem de texto retorna SSE com `start/delta/done` e persiste USER/ASSISTANT.
- **CA-04** — Usuário A não lista/lê conversas, mensagens, memórias ou auditorias do usuário B.
- **CA-05** — Upload de áudio válido retorna transcrição do backend.
- **CA-06** — Mensagem iniciada por áudio gera resposta textual salva e áudio TTS reproduzível no front.
- **CA-07** — Mensagem iniciada por texto não gera TTS.
- **CA-08** — Áudio inválido/grande/formato não suportado retorna 4xx claro; chat texto segue funcionando.
- **CA-09** — SQL `SELECT` e DDL (ex.: `CREATE TABLE`) executam com auditoria quando permitidos/confirmados.
- **CA-10** — DDL/destrutivo sem confirmação não executa; com confirmação executa e registra status.
- **CA-11** — SQL contra objeto sensível bloqueado retorna erro de política (403/422) e não executa.
- **CA-12** — Web fetch bloqueia URL local/privada inválida e aplica timeout/limite.
- **CA-13** — Memória salva em interação anterior é recuperada em nova interação do mesmo usuário.
- **CA-14** — Falhas STT/TTS/SQL/fetch geram erro tratado, sem segredo em log/resposta.
- **CA-15** — Portões QA passam (`lint`, `check-types`, `test`, `build`) nos workspaces afetados.

## 12. Testes e QA

- **Unit (API)**: política/classificação SQL, guardrails de fetch/SSRF, validação de áudio, orquestração texto vs áudio, seleção de memória, isolamento por `userId`.
- **Integration (API)**: rotas personal-ai (auth, CRUD conversas/mensagens, SSE, transcrição, áudio), confirmação SQL, auditoria.
- **Unit/UI (Web)**: render da página, envio texto, estado gravação, upload, reprodução áudio, erros.
- **E2E (mockado/ambiente)**: fluxo texto; fluxo áudio com STT/TTS fake.
- **Portões (`.docs/QA.md`)**: `bun run lint`, `bun run check-types`, `bun run test`, `bun run build`.

## 13. Riscos e dependências

- **Risco alto**: SQL com DDL/DML pode causar dano/exposição. Mitigação: auth + isolamento + política + confirmação + auditoria + denylist + timeout.
- **Risco alto**: isolamento incompleto por usuário ao reusar tabelas existentes. Mitigação: migration aditiva com `userId/scope` e testes de autorização.
- **Dependência**: engine STT/TTS local disponível/configurada. Mitigação: adapters + env + fake em testes.
- **Dependência**: browser com MediaRecorder. Mitigação: fallback texto.
- **Alvo não existente**: Pinecone/pgvector. Mitigação: Postgres MVP.

## 14. Decisões e Q&As

- **Q:** Agente fixo em código ou CRUD?
  - **A:** Fixo no backend. (confirmado)
- **Q:** Quem acessa / isolamento?
  - **A:** Usuário autenticado; tudo por `userId`. (confirmado)
- **Q:** Permitir DDL/criar tabelas?
  - **A:** Sim (confirmado). Com guardrails, auditoria e confirmação explícita para DDL/destrutivos.
- **Q:** STT/TTS onde/como?
  - **A:** No backend, local. (confirmado; engine concreta por adapter/env no plano)
- **Q:** Modalidade?
  - **A:** Texto→texto streaming; áudio→áudio. (confirmado)
- **Q:** Aprendizado?
  - **A:** Automático (memórias por usuário), best-effort pós-turno. (default confirmado)
- **Q:** RAG/Pinecone/fetch?
  - **A:** Postgres MVP; Pinecone fase 2; fetch web com guardrails. (default confirmado)
- **Q:** UI?
  - **A:** `/personal-ai` fora do AppShell, tema distinto. (default confirmado)
- **Q (default):** Histórico de conversas?
  - **A:** Sim, lista de conversas por usuário (padrão simples), dentro da UI do personal-ai.
- **Q (default):** Como confirmar DDL/destrutivo?
  - **A:** Solicitação pendente + confirmação explícita na UI (Aprovar/Cancelar) antes da execução; registrado em auditoria.
- **Q (default):** Formatos de áudio aceitos?
  - **A:** `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/wav` (e variantes comuns do browser), com limite configurável.

## 15. Referências

- `.specs/_template.md`
- `.docs/ARCHITECTURE.md`
- `.docs/BUSNIESS.md`
- `.docs/RULES.md`
- `.docs/DEVELOPMENT.md`
- `.docs/QA.md`
- `apps/api/prisma/schema.prisma`
- `apps/api/src/chat/` (SSE/chat)
- `apps/api/src/agents/` (padrão de slice)
- `apps/api/src/os-commands/` e `apps/api/src/agent-approvals/` (padrão de aprovação)
- `apps/web/src/app/router.tsx`
- `apps/web/src/features/chat-global/` (referência UX chat)
