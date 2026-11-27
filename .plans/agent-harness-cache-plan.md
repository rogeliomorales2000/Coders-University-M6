# Plano: Camada de cache no harness dos agentes (Redis + Postgres) — MVP retrieval RAG

## Problema

O fluxo de chat/RAG repete trabalho para queries equivalentes (embed + busca Qdrant + leitura de chunks), gerando custo/latência. Não há cache unificado no `apps/api`.

## Abordagem (MVP)

- Implementar cache **apenas para retrieval RAG** no `RetrieveRagContextUseCase`: consultar antes de embed+search; gravar após sucesso.
- Chave: query normalizada (`trim`, `toLowerCase()`, colapso de espaços) → `sha256` com prefixo `rag:retrieval:`.
- Valor: JSON serializável com o texto final retornado pelo retrieval (string) ou estrutura mínima `{ text: string }` (definir na implementação; manter compatível com uso atual).
- Abstração: `CachePort` em `apps/api/src/cache/domain/cache.port.ts` (ou `src/common/cache`).
- Adapters iniciais: `Noop/NullCacheAdapter` (fallback), `RedisCacheAdapter` (opcional, via `ioredis`) quando `REDIS_URL` (ou `CACHE_REDIS_URL`) estiver definido e `CACHE_ENABLED` não for `false`.
- Postgres como armazenamento persistente: **fora do escopo do código MVP** nesta iteração, salvo decisão rápida; registrar em ADR que a estratégia final (Redis primário + Postgres fallback/secundário) será detalhada. O plano prioriza Redis opcional + fallback silencioso.
- Configuração (env, nomes sugeridos): `CACHE_ENABLED` (default `true` se não setado? ou `false` até configurar), `RAG_CACHE_TTL_SECONDS` (default ex. 600), `REDIS_URL` / `CACHE_REDIS_URL`.
- Observabilidade: `Logger` no adapter/serviço com `debug/info` para hit/miss (sem logar valor completo).
- Resiliência: qualquer erro de cache → log + seguir fluxo sem cache (nunca lançar para o caller do retrieval no caminho do chat).

## Passos de implementação

1. **Estrutura de cache (API)**
   - Criar `apps/api/src/cache/` (ou `common/cache`): `domain/cache.port.ts`, `infrastructure/redis-cache.adapter.ts`, `infrastructure/memory-cache.adapter.ts` (útil para testes), `cache.module.ts` (opcional) ou providers no `RagModule`/app.
   - ESM + imports `.js`.
2. **Normalização de chave**
   - Função pura `normalizeRagQuery(text: string): string` e `buildRagCacheKey(normalized: string): string` (hash sha256). Colocar em `apps/api/src/cache/` (ex.: `key.util.ts`).
3. **Redis adapter**
   - Adicionar dependência `ioredis` em `apps/api/package.json`.
   - Implementar `RedisCacheAdapter`: conectar via URL, `get` retorna string|null, `set` com TTL (`EX`), tratar erros (log + retornar null no get, swallow no set).
4. **Wiring no RAG**
   - Em `RagModule`, prover `CachePort` (factory: se `CACHE_ENABLED=false` → no-op; se `REDIS_URL` presente → Redis; senão → no-op/memory conforme preferência; documentar).
   - Alterar `RetrieveRagContextUseCase` para: normalizar query → tentar `cache.get(key)` → se hit retorna parsed text → senão executa fluxo atual → `cache.set(key, text, ttl)`.
   - Manter fallback: se cache falhar em qualquer ponto, seguir como hoje (retorna null em erro interno já tratado, mas cache não deve virar erro).
5. **Env e docs**
   - Atualizar `apps/api/.env.example`: `CACHE_ENABLED`, `REDIS_URL` (ou `CACHE_REDIS_URL`), `RAG_CACHE_TTL_SECONDS`.
   - Atualizar `compose.yaml` opcionalmente com serviço `redis` (pode ficar para follow-up; documentar no plano/ADR se não fizer agora).
6. **Testes**
   - Unit: `key.util` (normalização + key estável), `RetrieveRagContextUseCase` com `CachePort` mock (hit retorna sem chamar embeddings/vectorStore/repo; miss chama e seta).
   - Manter testes existentes passando.
7. **QA e relatório**
   - Rodar `bun run --filter=api lint`, `bun run --filter=api check-types`, `bun run --filter=api test`, e `bun run build` (raiz ou filtro). Registrar passos manuais (habilitar Redis, repetir pergunta no chat, verificar logs hit/miss).

## Critérios de aceite (do spec, mapeados)

- CA-01: com cache habilitado e backend funcional, segunda execução da mesma query normalizada gera hit (testável via mock/spy).
- CA-02: miss executa retrieval normal e grava no cache com TTL.
- CA-03: falha do cache não quebra o chat/RAG (fallback).
- CA-04: env controla enable/disable e TTL.
- CA-05: testes unitários de normalização, hit/miss e fallback.

## Q&As (da spec/entrevista)

- MVP apenas retrieval RAG; embeddings/respostas LLM fora.
- Escopo global; chave só da query normalizada.
- Redis + Postgres mencionados: MVP prioriza Redis opcional + fallback; Postgres como persistência cache pode ser ADR/follow-up se não trivial.
- Normalização: trim + lowercase + colapso de espaços.
- Objetivo: reduzir custo (prioritário).
- Invalidação por reingestão: fora do MVP (TTL).

## Riscos

- Adicionar `ioredis` aumenta dependência; mitigar com adapter isolado e fallback.
- Estratégia híbrida Redis+Postgres adiada: documentar em ADR.
- Valor cacheado grande: considerar truncamento já existente no retrieval (MAX_CONTEXT_CHARS) como limite natural.
