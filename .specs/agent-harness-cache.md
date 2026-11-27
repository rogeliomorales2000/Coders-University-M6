---
title: Camada de cache no harness dos agentes (Redis + Postgres)
status: aprovada
created: 2026-11-27
updated: 2026-11-27
owner: usuário
type: feature
---

# Camada de cache no harness dos agentes (Redis + Postgres)

## 1. Contexto e problema

Hoje o fluxo de chat e RAG pode executar trabalho repetido para entradas equivalentes (ex.: mesma query de retrieval, embeddings e, futuramente, respostas de LLM), gerando custo e latência desnecessários (Qdrant, Ollama/LLM). Não existe uma camada de cache unificada no “harness” (orquestração em `apps/api`) para reaproveitar resultados.

A arquitetura atual (ver `.docs/ARCHITECTURE.md`) usa PostgreSQL e não lista Redis como stack implementado; o RAG já possui retrieval no chat com fallback silencioso. Esta feature introduz cache com suporte a **Redis** e **PostgreSQL**, com **MVP restrito a um tipo de cache** (definido abaixo).

## 2. Objetivo

Reduzir custo (prioridade) e latência evitando recomputação para entradas equivalentes via chave **exata após normalização**. No MVP, cachear **apenas resultados de retrieval RAG** (consulta normalizada → trechos/contexto recuperado), com **escopo global**, **TTL configurável**, e estratégia de armazenamento: **Redis como camada primária/compartilhada** e **PostgreSQL como camada de persistência/armazenamento** conforme decisão de implementação (detalhar no plano/ADR). Os demais alvos (embeddings isolados, respostas do LLM) ficam **fora do MVP**.

Resultado mensurável (MVP): em repetição de chat com a mesma query normalizada, o caminho RAG pode produzir **hit** de cache (log/telemetria mínima), reduzindo chamadas a embedding/Qdrant.

## 3. Escopo

### 3.1 Inclui (MVP)

- Abstração de cache no backend (`apps/api`) com porta (ex.: `CachePort`) e operações mínimas: `get`, `set`, `delete` (opcional).
- **Apenas cache de retrieval RAG** no fluxo de chat (`RetrieveRagContextUseCase` ou camada equivalente): antes de embed + busca Qdrant, consultar cache; em miss, executar retrieval e gravar.
- **Chave normalizada (exata)**: `trim`, conversão para minúsculas, colapso de espaços em branco consecutivos em um único espaço (definição final na implementação).
- **Escopo global** (o índice RAG é global).
- Suporte a **Redis** (configurado via env) como backend principal quando habilitado.
- Suporte a **PostgreSQL** como armazenamento persistente de cache (tabela dedicada ou estratégia definida no plano/ADR), usado conforme política (ex.: fallback quando Redis indisponível, ou camada secundária) — a estratégia concreta deve ser registrada.
- Configuração por ambiente: habilitar/desabilitar cache, URL/conexão Redis, TTL do cache RAG, etc.
- Logs mínimos de **hit/miss** no caminho RAG (sem conteúdo sensível em excesso).

### 3.2 Não inclui

- Cache de **respostas completas do LLM/chat** no MVP.
- Cache de **embeddings** como feature separada exposta no MVP (pode surgir como detalhe interno apenas se necessário; não é objetivo declarado).
- Invalidação automática ao reingerir documentos (aceitar **stale até TTL** no MVP).
- Cache semântico/similaridade de queries.
- UI para gerenciar cache, endpoints admin de limpeza no MVP (salvo decisão explícita futura).
- “Duas camadas em memória via Redis” como dois níveis separados além do Redis em si: interpretar **Redis** como camada compartilhada rápida e **PostgreSQL** como camada de armazenamento persistente; **L1 in-process** só se incluído explicitamente no plano (não obrigatório no MVP).

## 4. Personas e fluxos principais

- **Sistema (chat)**: normaliza a query de retrieval → consulta cache RAG → hit: usa contexto; miss: retrieval atual + grava cache → segue fluxo. Falhas de cache nunca quebram o chat (fallback).
- **Operador/DevOps**: define variáveis de ambiente (Redis, `CACHE_ENABLED`, TTL) e opera infraestrutura conforme ambiente.

Fluxos: (1) hit → menor latência/custo (sem embed+Qdrant para recuperação). (2) miss → fluxo normal + `set` no cache. (3) backend de cache indisponível → log de aviso + fluxo sem cache (ou alternativa definida), sem 5xx originado pelo cache.

## 5. Requisitos funcionais

- **RF-01**: O sistema DEVE expor uma abstração de cache (porta) com `get(key)`, `set(key, value, ttlSeconds?)`, `delete(key?)` opcional.
- **RF-02**: No MVP, o cache DEVE ser aplicado exclusivamente ao **retrieval RAG** no chat, com chave derivada da query normalizada (trim + lowercase + colapso de espaços).
- **RF-03**: O valor armazenado DEVE ser serializável (JSON) contendo o contexto/trechos necessários para o prompt (mesmo formato lógico usado hoje após retrieval).
- **RF-04**: O sistema DEVE suportar **Redis** como backend quando configurado.
- **RF-05**: O sistema DEVE suportar **PostgreSQL** como armazenamento de cache (modelo/tabela a definir), com política de uso documentada (primário/secundário/fallback) na implementação/ADR.
- **RF-06**: Deve existir **flag/env** para habilitar/desabilitar cache (`CACHE_ENABLED`, nome final a definir).
- **RF-07**: Deve existir **TTL configurável** para cache RAG (ex.: `RAG_CACHE_TTL_SECONDS`).
- **RF-08**: Falhas em Redis/Postgres DEVEM resultar em **fallback** silencioso para o fluxo atual (sem cache), com log de aviso.
- **RF-09**: O sistema DEVE registrar **hit/miss** do cache RAG em logs (nível apropriado), sem logar payloads completos em excesso.

## 6. Regras de negócio

- **RN-01**: Apenas a **query de retrieval** (mensagem/query usada para buscar contexto RAG) entra na chave no MVP; histórico completo da conversa não compõe a chave.
- **RN-02**: TTL padrão a definir na implementação (sugestão 300–3600 s); sempre configurável por env.
- **RN-03**: Dados cacheados devem respeitar expiração; não é garantia de frescor após reingestão até TTL expirar.
- **RN-04**: Conteúdo sensível: evitar logar valores de cache; retenção controlada por TTL.

## 7. Modelo de dados (proposta)

- **Redis**: chave com prefixo estável (ex.: `rag:retrieval:<sha256(normalized)>`), valor JSON, TTL.
- **PostgreSQL**: tabela sugerida `cache_entries` (`id`, `cache_key` único, `value` jsonb/text, `expires_at`, `created_at`). Se adotada, incluir migração Prisma e índices adequados. Alternativa: reutilizar padrão existente apenas se fizer sentido — decisão no plano.

## 8. Contratos/API

Nenhum endpoint HTTP público novo no MVP. Configuração exclusivamente por variáveis de ambiente e comportamento interno do chat/RAG.

## 9. Arquitetura e organização

- `apps/api` (NestJS, ESM, imports `.js`): módulo de cache compartilhado (ex.: `src/cache/` ou `src/common/cache/`) com `CachePort` e adapters (`RedisCacheAdapter`, `PostgresCacheAdapter`).
- Integração preferencial em `RetrieveRagContextUseCase` (ou ponto único de retrieval) para manter `StreamChatMessageUseCase` simples.
- Novas dependências (a confirmar no plano): cliente Redis (ex.: `ioredis`) e, se usar tabela, Prisma/migração. Atualizar `apps/api/.env.example` e `compose.yaml` apenas se Redis/Postgres de cache exigir (Redis pode ser serviço adicional no compose).
- Registrar decisão de estratégia (Redis-only vs Redis+Postgres, ordem, fallback) em ADR quando implementado.

## 10. Requisitos não funcionais

- **Performance**: hit deve evitar embed + chamada Qdrant + leitura de chunks no melhor caso.
- **Resiliência**: cache é otimização, nunca requisito funcional para responder (fallback obrigatório).
- **Observabilidade**: logs estruturados de hit/miss e falhas de cache (sem PII desnecessária).
- **Segurança**: credenciais em env; não expor segredos em logs.

## 11. Critérios de aceite

- **CA-01**: Com cache habilitado e Redis funcional, duas execuções de retrieval para a **mesma query normalizada** resultam em **hit** na segunda (verificável por teste com mock/spy ou log).
- **CA-02**: Em **miss**, o sistema executa retrieval normal e persiste o resultado no cache com TTL.
- **CA-03**: Se o backend de cache falhar, o chat/RAG continua operando via fluxo sem cache (sem erro 5xx atribuído ao cache).
- **CA-04**: Variáveis de ambiente permitem ligar/desligar cache e ajustar TTL.
- **CA-05**: Testes unitários cobrem normalização, hit/miss e fallback em erro do adapter.

## 12. Testes e QA

- Unit: normalização de chave, comportamento do `CachePort` mockado, integração em `RetrieveRagContextUseCase`.
- Integração (opcional): Redis/Postgres em ambiente de teste conforme disponibilidade.
- Seguir `.docs/QA.md`: lint, check-types, testes afetados, build.

## 13. Riscos e dependências

- Estratégia híbrida Redis+Postgres pode gerar complexidade; mitigar com MVP simples e ADR.
- Stale até TTL após reingestão de documentos RAG (documentado).
- Serialização grande pode impactar memória/latência; limitar tamanho do payload cacheado se necessário (a definir).
- Nova dependência operacional (Redis) em dev/prod.

## 14. Decisões e Q&As (entrevista)

- **Q:** O que cachear? **A:** Interesse declarado em (a) retrieval RAG, (b) embeddings, (c) respostas LLM. **MVP:** somente **(a) retrieval RAG**.
- **Q:** Escopo? **A:** **Global**.
- **Q:** Armazenamento? **A:** **Redis e PostgreSQL** (ambos). MVP deve definir política concreta (ex.: Redis primário + Postgres como fallback/persistência secundária) e registrar em ADR/plano.
- **Q:** Chave? **A:** **Exata após normalização**: trim, lowercase, colapso de espaços em branco (detalhe fino na implementação).
- **Q:** Objetivo? **A:** **Reduzir custo** (prioritário), com ganho de latência.
- **Q:** “Camadas em memória via Redis, 2 em storage Postgres”? **A:** Interpretado como **Redis** (cache compartilhado/rápido) + **PostgreSQL** (armazenamento persistente). Não há dois níveis separados em memória além de possíveis caches locais futuros; isso deve ser esclarecido no plano se surgir.
- **Q:** Invalidação? **A:** Fora do MVP (TTL). Invalidação por reingestão é evolução futura.

## 15. Referências

- `.docs/ARCHITECTURE.md`
- `apps/api/src/rag/application/use-cases/retrieve-rag-context.use-case.ts`
- `apps/api/src/chat/application/use-cases/chat.use-cases.ts`
- `.specs/rag-ingestion-local-vectorstore.md`
- `.docs/RULES.md`, `.docs/QA.md`
