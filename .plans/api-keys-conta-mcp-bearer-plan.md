# Plano — API keys por conta e autenticação Bearer no MCP

> Spec: `./.specs/api-keys-conta-mcp-bearer.md` (status: aprovada)  
> Criado: 2026-03-06  
> Fonte do conceito: entrevista via `feature-concept` (resumos abaixo) + refinamento da spec.

## Problema

- A plataforma não permite que cada **conta (usuário)** crie/revogue **API keys** próprias para autenticação em integrações.
- O **MCP exposto** (`/mcp`) hoje aceita apenas `x-api-key` igual a `MCP_SERVER_API_KEY` (env), sem suporte a **Bearer** por API key de usuário.

## Objetivo

Permitir que usuários autenticados criem e revoguem API keys (exibidas uma vez), com limite/expiração/revogação definidos, e permitir que `/mcp` aceite `Authorization: Bearer <api_key>` (validando contra DB) **além** de manter `x-api-key` (env), com precedência clara.

## Escopo (in / out)

### In

- Tabela/modelo `api_keys` (por `User`), hash **SHA-256**, prefixo opcional para UI, `expiresAt` (15 min), `revokedAt`, `lastUsedAt` opcional.
- Endpoints REST autenticados (JWT/cookie) para listar/criar/revogar API keys (limite **10 utilizáveis** = não revogadas e não expiradas).
- Ajuste do `McpApiKeyGuard`/fluxo do `/mcp`: Bearer primeiro; se Bearer presente e inválido → **401** (sem fallback); senão aceita `x-api-key` env se configurado.
- UI web (Apps Studio) para listar/criar/revogar com exibição do segredo **uma vez** e mensagens em pt-BR.
- Documentação em `.docs/DEVELOPMENT.md` e/ou `.docs/ARCHITECTURE.md` sobre autenticação do MCP (Bearer + env).

### Out

- Escopos/permissões granulares nas API keys (herdam tudo do dono no contexto do `/mcp`).
- Rotação dedicada além de criar+revogar.
- Aplicar API keys a todas as rotas REST da API (fora do `/mcp`) nesta entrega.
- Integração com servidores MCP externos (`mcp_servers`).
- Keys de organização/compartilhadas.

## Personas / fluxo principal

- **Usuário autenticado** (dono da conta): gerencia API keys na web (listar/criar/revogar). Usa a key em clientes MCP via `Authorization: Bearer <secret>`.
- Fluxos principais (resumo): criar (retorna segredo uma vez) → listar metadados → revogar (invalida) → autenticar em `/mcp` com Bearer (ou fallback para `x-api-key` apenas se não houver tentativa Bearer válida, conforme RN-08).

## Regras de negócio chave (resumo)

- RN-01: key pertence a um `User`; sem acesso cruzado.
- RN-02: máx. **10** keys **utilizáveis** (`revokedAt IS NULL` e `expiresAt > now` no create).
- RN-03: segredo não armazenado em claro; **SHA-256** do segredo; prefixo só para UI.
- RN-04: segredo só no `POST` de criação.
- RN-05: `expiresAt = createdAt + 15 minutos`.
- RN-06: revogar = `revokedAt = now()`.
- RN-07: key dá permissões do dono no `/mcp` (tools atuais).
- RN-08/precedência: se Bearer presente → valida Bearer; se Bearer inválido/revogado/expirado → **401** (sem fallback). `x-api-key` env só quando não há Bearer válido.

## Dados e integrações

- **DB (Prisma/Postgres):** nova tabela `api_keys` (ver spec §7). Migração necessária.
- **Auth:** reaproveitar JWT/cookie (`AuthGuard`) para endpoints de gestão.
- **MCP:** `mcp-server` guard/controller ajustados; sem mudança nas tools em si.
- **Web:** nova feature `api-keys` (sugestão) com TanStack Query + Zod + react-hook-form.

## Decisões técnicas (propostas)

- Backend: módulo/slice dedicado `apps/api/src/api-keys/*` (ou dentro de `auth` se mais simples) com camadas `interface/application/domain/infrastructure`, ESM `.js`.
- Geração: CSPRNG; hash SHA-256 (formato hex ou base64url, a definir no plano de implementação).
- Endpoints sugeridos: `GET /api-keys`, `POST /api-keys`, `DELETE /api-keys/:id` (ou `/revoke`) — alinhar ao padrão do projeto.
- Precedência no guard: checar `Authorization` Bearer primeiro; falha → 401; senão checar `x-api-key`.

## Critérios de aceite (referência)

Ver `./.specs/api-keys-conta-mcp-bearer.md` §11 (CA-01 … CA-12).

## Riscos e dependências

- TTL 15 min pode ser curto para integrações reais (decisão confirmada; mudança futura exige nova spec).
- Documentar precedência em `.docs/DEVELOPMENT.md` para evitar confusão de clientes.
- Nunca logar segredos; exibição única na UI/API de criação.

## Q&As (registradas)

- **Q1–Q8, P1, P2** (2026-03-06): ver seção 14 da spec `api-keys-conta-mcp-bearer.md`. Resumo: conta = User; API+UI; SHA-256 + prefixo + CSPRNG, segredo uma vez; escopo = dono no `/mcp`; TTL 15 min; MCP aceita Bearer e mantém `x-api-key` com precedência (Bearer primeiro; se Bearer inválido → 401); revogação `revokedAt`; limite 10 utilizáveis.

## Próximos passos

1. Criar plano detalhado de implementação (passos, arquivos, migrações, testes) em iteração `implement-me` ou antes, validando com o usuário se o escopo não for trivial.
2. Implementar backend (DB + API keys + guard MCP) com testes.
3. Implementar UI web + MSW/testes conforme padrão.
4. Atualizar docs (`DEVELOPMENT.md`, `ARCHITECTURE.md`) e rodar portões de QA.
