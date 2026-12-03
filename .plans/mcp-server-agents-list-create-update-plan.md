# Plano — Servidor MCP exposto: tools de agentes (listar, criar, atualizar)

## 1) Contexto

- Spec: `./.specs/mcp-server-agents-list-create-update.md` (rascunho, refinada em 2026-12-02).
- Objetivo: expor servidor MCP via HTTP na `apps/api` com 3 tools (`agents_list`, `agents_create`, `agents_update`) mapeadas para `apps/api/src/agents/*`, autenticação obrigatória.
- Fora do escopo: delete/configs/chat/memórias, transporte stdio, OAuth completo, UI dedicada.

## 2) Decisões fechadas (feature-concept)

- **1)** Usar `@modelcontextprotocol/sdk` no `apps/api` (já usado no lado cliente; avaliar API do servidor HTTP conforme versão).
- **2)** Autenticação obrigatória: header **`x-api-key`** com valor vindo de env **`MCP_SERVER_API_KEY`** (obrigatória em ambientes expostos; se ausente em dev, documentar comportamento — sugerir falha ao iniciar ou rejeitar todas as requisições). Sem segredos no repo.
- **3)** Transporte HTTP: **definir no plano/implementação** (SSE ou Streamable HTTP) o mais simples compatível com o SDK e com clientes MCP comuns; documentar no `.docs/DEVELOPMENT.md`.
- **4)** Testes: priorizar **(A)** testes unitários da camada de adaptação MCP→use-cases + **(B)** tentar teste de integração do servidor MCP quando viável; sempre registrar validação manual nos passos de QA.

## 3) Arquivos/áreas previstos (apps/api)

- Novo módulo, ex.: `apps/api/src/mcp-server/` (nome ajustável):
  - `mcp-server.module.ts`
  - `interface/http/` (controller/handler do endpoint MCP HTTP, guard de API key)
  - `application/` ou `infrastructure/` com adaptadores das tools chamando `AgentsService`/use-cases existentes
- Registro do módulo em `AppModule` (ou conforme padrão).
- `apps/api/.env.example`: adicionar `MCP_SERVER_API_KEY` (comentado/exemplo).
- Documentação: `.docs/DEVELOPMENT.md` (seção servidor MCP exposto: URL, header, env, exemplo de cliente), `.docs/ARCHITECTURE.md` (mover item 4.5 de “Alvo” para “Implementado” se concluído).

## 4) Passos de implementação (sugerido)

1. Explorar `@modelcontextprotocol/sdk` (versão no repo) para servidor HTTP (exemplos no código cliente `apps/api/src/mcp/*` e docs da lib) e escolher padrão (SSE vs Streamable HTTP).
2. Criar módulo `mcp-server` com guard/middleware que valida `x-api-key === process.env.MCP_SERVER_API_KEY` (401 se ausente/inválida).
3. Implementar tool `agents_list`: mapear entrada `{q,categoria,tags,status,page,pageSize}` para chamada ao caso de uso/listagem de agents; retornar formato compatível com API atual.
4. Implementar tool `agents_create`: mapear payload para `POST /agents` equivalente (incl. `config` opcional); reutilizar validações/use-cases.
5. Implementar tool `agents_update`: mapear `{id, ...patch}` para `PATCH /agents/:id` (campos permitidos: nome, descricao, categoria, tags, status, systemPrompt).
6. Registrar endpoint HTTP do servidor MCP e testar manualmente com cliente MCP simples (ou script) — documentar passos.
7. Testes: unitários dos adaptadores (mocks dos use-cases); tentativa de integração se viável.
8. Atualizar `.docs/DEVELOPMENT.md`, `.env.example`, `.docs/ARCHITECTURE.md` conforme necessário.
9. Rodar QA: `bun run lint`, `bun run check-types`, testes tocados, `bun run format` (na raiz ou filtros adequados).

## 5) Contratos das tools (referência)

- `agents_list`: in `{ q?, categoria?, tags?, status?, page?, pageSize? }` → out: lista + paginação (igual REST atual).
- `agents_create`: in = body de criação de agent (incl. `config?`) → out = agent criado.
- `agents_update`: in `{ id, nome?, descricao?, categoria?, tags?, status?, systemPrompt? }` → out = agent atualizado.
  Erros: 401 sem/ inválida key; 400 validação; 404 não encontrado; 409 conflito — mapeados para erro MCP legível.

## 6) Critérios de pronto

- CA-01..CA-07 da spec atendidos ou pendências documentadas.
- Sem segredos commitados; `MCP_SERVER_API_KEY` documentada como obrigatória.
- QA verde nos portões aplicáveis.

## 7) Riscos

- API do SDK de servidor HTTP pode variar por versão → validar na implementação.
- Clientes MCP podem esperar formato específico de erro → padronizar mensagens claras.
- Exposição de escrita exige cuidado com auth → reforçar logs sem vazar key.
