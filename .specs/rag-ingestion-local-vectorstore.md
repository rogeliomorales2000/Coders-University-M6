---
title: Ingestão de dados e RAG com vetor store local (Docker)
status: aprovada
created: 2026-11-27
updated: 2026-11-27
owner: usuário
type: feature
---

# Ingestão de dados e RAG com vetor store local (Docker)

## 1. Contexto e problema

Hoje a plataforma gerencia agentes e chat (texto) com Ollama/LangChain, mas **não possui ingestão de documentos/conhecimento externo** nem busca semântica (RAG). A arquitetura atual (ver `.docs/ARCHITECTURE.md`) inclui API NestJS, PostgreSQL, chat SSE e MCP; não há pipeline de chunking, embeddings nem armazenamento vetorial implementado.

Esta feature introduz uma **base de conhecimento global** alimentada por ingestão (colar texto ou enviar arquivos) persistida em um **vetor store local via Docker** (MVP), com uso em **recuperação automática (retrieval)** no fluxo de chat dos agentes (trechos relevantes injetados no contexto). O objetivo é permitir especialização dos agentes por documentos internos sem múltiplas integrações externas complexas no MVP.

Itens “Alvo” citados na solicitação original como “Pinecone + Docker (local)” foram ajustados pela decisão: usar **vetor DB local em contêiner Docker** (não Pinecone Cloud) — registrado em Q&As.

## 2. Objetivo

Permitir que operadores insiram conhecimento (texto colado ou arquivos `.md`, `.txt`, `.pdf`, `.doc`, `.docx`) via API e uma nova página web (`/rag`), com processamento **no backend** (extração/parsing, chunking, embeddings) e indexação em um **vetor store local em Docker**. Em conversas de chat, o sistema deve realizar **retrieval automático** de trechos relevantes (escopo global) e incorporá-los ao contexto do modelo, de forma mensurável (ingestão concluída retorna contagem de chunks/indexados; chat pode citar uso de contexto RAG em logs/metadata quando aplicável).

## 3. Escopo

### 3.1 Inclui

- **Infra local (Docker)**: serviço de vetor store local no `compose.yaml` (ex.: Qdrant) para desenvolvimento, com variáveis de ambiente documentadas (`.env.example` da API).
- **Backend (`apps/api`)**: módulo/área sob rota base **`/rag`** para ingestão (texto e upload de arquivos), parsing no servidor, chunking, geração de embeddings (via provedor configurável; MVP pode usar Ollama embeddings se disponível ou adapter definido) e persistência de metadados de fontes/chunks em PostgreSQL (Prisma) + vetores no store.
- **Formatos aceitos (MVP)**: `.md`, `.txt`, `.pdf`, `.doc`, `.docx` (extração de texto no backend).
- **Escopo de dados**: **global** (visível/recuperável para todos os agentes ativos), sem vínculo obrigatório por agente no MVP.
- **Frontend (`apps/web`)**: nova rota (ex.: `/rag`), nova página de ingestão (campo de texto + seleção de arquivos), link no menu lateral (sidebar) do Agents Studio, integração com API (mock MSW e modo real), estados de loading/erro/sucesso.
- **Chat (integração RAG)**: **retrieval automático** ao processar mensagem do usuário (busca por similaridade com a query) e injeção de trechos relevantes no prompt/contexto do modelo, respeitando limites de tokens/tamanho (truncamento/limite de chunks).
- **Documentação**: atualização de `.docs/ARCHITECTURE.md` (seção implementado/alvo conforme resultado) e notas em README/env exemplo quando aplicável.

### 3.2 Não inclui

- Múltiplas integrações de fontes externas (Google Drive, Notion, crawlers, etc.) além de upload/paste manual.
- Pinecone Cloud ou outros SaaS de vetor como requisito obrigatório no MVP (decisão: vetor local em Docker).
- Gestão avançada de conhecimento: versionamento de documentos, edição in-place de chunks, exclusão granular por chunk na UI (pode ficar para evolução; o MVP deve definir mínimo viável).
- Autenticação/autorização de ingestão (segue modelo atual do produto, sem login dedicado nesta fase).
- Reranking sofisticado, filtros complexos por metadata na UI avançada, ou avaliação automática de qualidade do RAG (pode ser evolução).
- Suporte a imagens/OCR em PDFs escaneados no MVP (exceto se trivial com lib escolhida; tratar como limitação/risco).

## 4. Personas e fluxos principais

- **Operador/administrador do Agents Studio**: acessa o menu “RAG” (nome final a definir), cola texto ou envia arquivos, submete ingestão e vê feedback (sucesso, erros por arquivo, contagem de chunks).
- **Usuário final do chat**: conversa normalmente com um agente; o sistema busca automaticamente trechos relevantes na base global e os usa no contexto (sem etapa manual obrigatória no MVP, salvo decisão contrária).

Fluxos principais:

1. **Ingestão por texto**: usuário abre `/rag`, preenche campo de texto (e opcionalmente título/fonte), envia → API extrai/normaliza → chunking → embeddings → upsert no vetor store e registros em Postgres → resposta com resumo (ex.: N chunks criados).
2. **Ingestão por arquivos**: usuário seleciona um ou mais arquivos permitidos → upload → backend valida tipo/tamanho → extrai texto (por formato) → chunking → embeddings → indexação → resposta listando sucessos/falhas por arquivo.
3. **Chat com RAG automático**: usuário envia mensagem → backend gera embedding da query (ou usa fluxo equivalente) → busca top-k chunks no vetor store (global) → monta prompt com trechos recuperados (dentro de limite) + instruções/memórias existentes → chama modelo → persiste mensagens como hoje.

Estados de erro: arquivo inválido/tamanho excedido, falha de parsing, falha no vetor store/embeddings, timeout — retornos claros e, na UI, mensagens por item quando batch.

## 5. Requisitos funcionais

- **RF-01**: O sistema DEVE disponibilizar uma **nova rota web** para ingestão RAG (ex.: `/rag`) acessível pelo menu lateral do Agents Studio.
- **RF-02**: A página de ingestão DEVE permitir **colar texto** em um campo e submetê-lo para ingestão.
- **RF-03**: A página de ingestão DEVE permitir **selecionar arquivos** com extensões `.md`, `.txt`, `.pdf`, `.doc`, `.docx` (validação no cliente e reforço no servidor).
- **RF-04**: O backend DEVE expor endpoints sob **`/rag`** (ex.: `POST /rag/ingest/text`, `POST /rag/ingest/files` ou equivalente documentado) para receber ingestão.
- **RF-05**: O backend DEVE realizar **extração de texto** a partir dos formatos suportados (incluindo PDF/DOC/DOCX) no servidor.
- **RF-06**: O backend DEVE aplicar **chunking** configurável (tamanho/overlap ou estratégia documentada) antes da indexação.
- **RF-07**: O backend DEVE gerar **embeddings** para chunks (e para queries no retrieval) usando um provedor configurável por ambiente (MVP: definição explícita em config/env).
- **RF-08**: O backend DEVE armazenar vetores e metadados necessários no **vetor store local em Docker** e DEVE persistir metadados de fontes/ingestões no PostgreSQL (Prisma) para rastreabilidade.
- **RF-09**: O escopo de recuperação DEVE ser **global** (todos os agentes podem usar os trechos indexados) no MVP.
- **RF-10**: No fluxo de chat, o sistema DEVE executar **retrieval automático** (busca por similaridade) a partir da mensagem do usuário e injetar trechos relevantes no contexto do modelo, com limite máximo de chunks/tokens/documentado.
- **RF-11**: A API DEVE retornar erros estruturados (códigos/status claros) para validação, parsing e falhas de infraestrutura (vetor store/embeddings).
- **RF-12**: O `compose.yaml` (raiz) DEVE incluir (ou documentar) o serviço do vetor store local necessário para desenvolvimento, com instruções em docs/env.

## 6. Regras de negócio

- **RN-01**: Tipos de arquivo permitidos no MVP: apenas `.md`, `.txt`, `.pdf`, `.doc`, `.docx`. Outros formatos devem ser rejeitados com mensagem clara.
- **RN-02**: Limites de tamanho (por arquivo e/ou total por requisição) DEVEM ser definidos e aplicados (valores padrão a definir na implementação; registrar em Q&As se alterados).
- **RN-03**: Conteúdo extraído vazio ou ilegível após parsing DEVE resultar em falha de ingestão para aquele item (com motivo), sem criar chunks “fantasma”.
- **RN-04**: Chunks indexados DEVEM conter metadados mínimos: identificação da fonte (nome/origem), timestamp de ingestão, e identificador de documento/ingestão para auditoria.
- **RN-05**: Retrieval no chat DEVE usar apenas o índice global do MVP; não misturar com memórias hard do agente além do comportamento já definido (podem coexistir no prompt, com ordem documentada).
- **RN-06**: Falha no retrieval (vetor store indisponível) NÃO deve impedir o envio da mensagem no chat quando o produto decidir fallback silencioso; o comportamento MVP (fallback: responder sem contexto RAG e logar aviso) DEVE ser documentado.
- **RN-07**: Dados ingeridos são considerados conteúdo operacional; não armazenar credenciais/segredos em texto ingerido de forma intencional (orientação na UI, não garantia automática no MVP).

## 7. Modelo de dados

Proposta MVP (ajustar em implementação):

- **PostgreSQL (Prisma)**: `rag_documents` — `id` (UUID), `source_type` (`TEXT` | `FILE`), `title` (varchar, opcional), `filename` (varchar, opcional), `mime_type` (varchar, opcional), `status` (`PENDING` | `PROCESSING` | `COMPLETED` | `FAILED`), `error_message` (text, opcional), `chunks_count` (int, default 0), `created_at`, `updated_at`. Índices em `created_at` e `status`.
- **PostgreSQL (Prisma)**: `rag_chunks` — `id` (UUID), `document_id` (FK → rag_documents, on delete cascade), `chunk_index` (int), `content` (text), `vector_id` (varchar, referência externa no store), `created_at`. Índice único em `(document_id, chunk_index)`.
- **Vetor store local (Docker, padrão MVP)**: **Qdrant** em `compose.yaml` (serviço `qdrant`), coleção ex.: `rag_chunks_v1`, vetores com dimensão conforme modelo de embeddings configurado, payload: `{ documentId, chunkId, chunkIndex, sourceName }`. Config via env (ex.: `QDRANT_URL`, `QDRANT_API_KEY` opcional em local).
- Migrações Prisma para tabelas relacionais; volume Docker para persistência do Qdrant documentado.

## 8. Contratos/API (MVP)

Base: `/rag` (prefixo no controller NestJS, ex.: `@Controller('rag')`).

- `POST /rag/ingest/text` — `Content-Type: application/json`. Body: `{ "text": string (1..N), "title"?: string (max 200) }`. **201**: `{ "documentId": string, "status": "COMPLETED"|"FAILED", "chunksCount": number, "errorMessage"?: string }`. **400** validação; **422** se texto vazio após normalização; **503** se vetor store/embeddings indisponíveis (com mensagem clara).
- `POST /rag/ingest/files` — `multipart/form-data`, campo `files` (um ou vários). Tipos permitidos: `.md`, `.txt`, `.pdf`, `.doc`, `.docx` (validação por extensão e/ou MIME). Limites sugeridos (MVP): **até 10 arquivos por requisição**, **até 15 MB por arquivo** (ajustáveis por env). **201/200**: `{ "results": Array<{ "filename": string, "documentId"?: string, "status": "COMPLETED"|"FAILED", "chunksCount"?: number, "errorCode"?: string, "errorMessage"?: string }> }`. **400** se nenhum arquivo ou formato inválido em lote.
- (Opcional MVP) `GET /rag/documents?limit=1..50` (default 20) — `{ "data": Array<{ id, sourceType, title, filename, status, chunksCount, createdAt }> }`.
- Chat: `POST /agents/:agentId/conversations/:conversationId/messages` (SSE) — comportamento inalterado no contrato; internamente pode executar retrieval RAG antes do prompt (best-effort). **Eventos SSE mantidos**: `start`, `delta`, `done`, `error`.

Códigos de erro (padrão do projeto): **400** validação, **415** tipo não suportado, **422** parsing sem texto extraível, **503** dependências externas (Qdrant/embeddings) indisponíveis.

## 9. Arquitetura e organização

- **Backend**: novo módulo `rag` em camadas `interface` / `application` / `domain` / `infrastructure`, ESM, imports `.js`. Prisma para metadados; cliente do **Qdrant** (ex.: `@qdrant/js-client-rest`) para upsert/search.
- **Embeddings**: porta `EmbeddingPort` (adapter implementável via Ollama ou outro provedor configurado por env), isolando use cases.
- **Chunking/parsing**: serviços dedicados; libs sugeridas (a validar na implementação): parsing de PDF (ex.: `pdf-parse`), DOCX (ex.: `mammoth`), texto/Markdown lido diretamente — registrar dependências em `apps/api/package.json`.
- **Frontend**: feature `apps/web/src/features/rag` (API client, hooks TanStack Query, schemas Zod, página de ingestão), rota (ex.: `/rag`) em `routes/`, item no menu lateral (shell) com label “RAG” ou “Base de conhecimento” (decidir em UI).
- **Docker**: adicionar serviço `qdrant` em `compose.yaml` (porta padrão 6333), volume nomeado para dados; variáveis em `apps/api/.env.example` (`QDRANT_URL`, modelo de embeddings, limites opcionais).

## 10. Requisitos não funcionais

- **Segurança**: validar extensão/MIME e tamanho no servidor; sanitizar nomes de arquivo; não logar corpo completo dos documentos.
- **Performance (MVP)**: ingestão síncrona com timeout razoável (ex.: 60–120 s por requisição, configurável); limites de arquivos/tamanho reduzem risco de OOM/timeout.
- **Observabilidade**: logs estruturados por documento/etapa (parse, chunk, embed, upsert) com contagens e duração.
- **Compatibilidade**: se RAG desabilitado (`RAG_ENABLED=false` ou Qdrant indisponível na inicialização conforme decisão), endpoints podem retornar 503 e o chat continua sem retrieval (fallback).
- **Acessibilidade/UX (web)**: formulário rotulado, estados de carregamento, erros por arquivo em lote, textos em pt-BR.

## 11. Critérios de aceite

- **CA-01**: Existe rota web `/rag` com link visível no menu lateral do Agents Studio; a página carrega em `VITE_API_MODE=mock` (MSW) e em `real` conforme padrão do `apps/web`.
- **CA-02**: Envio de texto via formulário retorna resposta de sucesso com `documentId` e `chunksCount >= 1` (quando texto não vazio) e o registro aparece na listagem mínima (se implementada) ou é confirmável via API.
- **CA-03**: Upload de pelo menos um `.txt` e um `.md` retorna sucesso; upload de extensão não permitida retorna **415** (ou **400**) com mensagem em pt-BR.
- **CA-04**: Para `.pdf`/`.doc`/`.docx`, há teste manual documentado cobrindo sucesso ou falha de parsing com mensagem tratada (sem stacktrace exposta ao cliente).
- **CA-05**: Em teste manual, após ingestão de conteúdo relevante, uma mensagem no chat utiliza contexto RAG (evidência em log/debug ou comportamento observável); em teste automatizado, a montagem do prompt inclui trechos recuperados quando o mock de retrieval retorna resultados.
- **CA-06**: Com Qdrant (ou vetor store) indisponível, `POST /rag/ingest/*` retorna **503** com mensagem clara; chat continua respondendo sem contexto RAG (fallback) e registra aviso em log.
- **CA-07**: `compose.yaml` inclui serviço do vetor store local (Qdrant) documentado; `apps/api/.env.example` lista variáveis necessárias (`QDRANT_URL`, configuração de embeddings).

## 12. Testes e QA

- **API (unit)**: validação de schema (texto/arquivos), rejeição de tipos/tamanhos, chunking com texto fixo, parsing com fixtures mínimas em `test/fixtures` (quando aplicável), e montagem de contexto RAG no prompt do chat (com adapter/mock de retrieval).
- **API (integração/e2e)**: fluxo de ingestão com `EmbeddingPort` e cliente Qdrant mockados (ou fakes) verificando persistência em Postgres; falha de dependência retorna 503.
- **Web**: testes de componente da página RAG (estados, validação, envio) e handlers MSW para `/rag/ingest/text`, `/rag/ingest/files`, `/rag/documents` (se existir).
- **Portões**: conforme `.docs/QA.md` (`bun run lint`, `bun run check-types`, testes dos workspaces afetados, `bun run build`).
- **QA manual** (registrar no relatório): subir `docker compose up` (incluindo Qdrant), configurar envs, ingerir texto e arquivos de exemplo, validar chat com retrieval, testar indisponibilidade do Qdrant.

## 13. Riscos e dependências

- **Escolha do vetor store local**: definir concretamente (ex.: Qdrant) na implementação; impacto em libs e Docker.
- **Qualidade de parsing** `.doc`/`.docx`/PDF pode variar; mitigar com limites e mensagens claras, e possibilidade de evoluir libs.
- **Embeddings**: dependência de modelo/serviço (Ollama ou outro); latência e custo/local de CPU/GPU.
- **Chunking**: parâmetros ruins prejudicam retrieval; começar com defaults simples e documentar.
- **Escopo “anexar ao chat” (a)**: retrieval automático aumenta latência e consumo de tokens; exigir limites (top-k, max chars).
- Itens “Alvo” antigos (“Pinecone”) não existem; esta spec adota vetor local em Docker por decisão do usuário.

## 14. Decisões e Q&As (entrevista)

- **Q:** “Pinecone + Docker (local)”? **A:** Decisão **(b)** — usar **vetor DB local em Docker** (não Pinecone Cloud). O texto original da solicitação é ajustado nesta spec.
- **Q:** Finalidade da ingestão? **A:** Dados viram **chunks + embeddings** em vetor store para **RAG usado por agentes no chat** (global).
- **Q:** Escopo dos dados ingeridos? **A:** **Global** (todos os agentes podem usar).
- **Q:** Onde processar parsing/upload? **A:** **Backend** (API NestJS).
- **Q:** Local da feature web? **A:** **Nova rota para RAG** + novo link no menu lateral.
- **Q:** MVP inclui anexar ao chat? **A:** Sim — **(a) retrieval automático** ao enviar mensagem (buscar trechos relevantes e injetar no contexto). Anexo manual fixo por conversa fica fora do MVP, salvo inclusão explícita futura.
- **Q:** Formatos? **A:** `.md`, `.txt`, `.pdf`, `.doc`, `.docx`, processados no backend.

## 15. Referências

- `.docs/ARCHITECTURE.md` (stack, estrutura, chat, limites)
- `apps/api/src/chat/*` (ponto de injeção de contexto no prompt)
- `compose.yaml` e `apps/api/.env.example` (infra local e env)
- `.specs/agent-memory-and-guardrails.md` (padrão de injeção de contexto/memórias no chat)
- `.docs/RULES.md`, `.docs/QA.md`
