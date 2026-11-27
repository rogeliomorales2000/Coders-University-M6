# ADR 0005: Cache de retrieval RAG no chat (MVP Redis opcional)

- **Status:** Aceito
- **Data:** 2026-11-27

## Contexto

O fluxo de chat executa retrieval RAG (embedding da query + busca no Qdrant + leitura de chunks) a cada mensagem. Consultas equivalentes (mesma query normalizada) repetem custo de inferência/IO. A spec `agent-harness-cache.md` (aprovada) define MVP de cache apenas para **retrieval RAG**, escopo global, chave normalizada exata, com suporte a Redis e PostgreSQL no desenho futuro.

## Decisão

No `apps/api` (NestJS, ESM):

- Implementar abstração `CachePort` (`get`/`set`/`delete?`) em `src/cache`.
- Aplicar cache **somente** em `RetrieveRagContextUseCase`: chave = `rag:retrieval:<sha256(trim + lowercase + colapso de espaços)>`, valor JSON `{ "text": string }`, TTL configurável (`RAG_CACHE_TTL_SECONDS`, padrão 600 s).
- Backend MVP: **Redis opcional** via `REDIS_URL`/`CACHE_REDIS_URL` com `ioredis`; se desabilitado (`CACHE_ENABLED=false`) ou sem URL, usa adapter no-op. Falhas de cache são **fallback silencioso** (log + fluxo sem cache).
- **PostgreSQL como armazenamento persistente de cache** fica adiado: não implementado nesta iteração. A estratégia final (Redis primário, Postgres secundário/fallback ou tabela dedicada) será definida em iteração futura/ADR complementar se necessário.
- `compose.yaml` não ganhou serviço Redis nesta entrega (pode ser adicionado depois).

## Consequências

- Reduz chamadas a embeddings/Qdrant para queries repetidas quando Redis está ativo.
- Risco de dados **stale** até expirar TTL após reingestão de documentos RAG (aceito no MVP).
- Operação requer Redis opcional em ambientes que queiram o ganho; em desenvolvimento sem Redis, comportamento é idêntico ao anterior (sem cache).
- Aumenta dependência (`ioredis`) isolada no adapter.
