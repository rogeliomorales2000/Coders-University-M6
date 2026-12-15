---
title: API keys por conta e autenticação Bearer no MCP
status: aprovada
created: 2026-03-06
updated: 2026-03-06
owner: usuário solicitante
type: feature
---

# API keys por conta e autenticação Bearer no MCP

## 1. Contexto e problema

- Hoje a autenticação da aplicação web usa **JWT em cookie** (`AuthGuard` global), com registro/login/logout em `apps/api/src/auth/*` (modelo `User`).
- O **MCP exposto pela plataforma** (`POST/ALL /mcp`, `McpHttpController`) é protegido por `McpApiKeyGuard`, que exige o header **`x-api-key`** igual à variável de ambiente **`MCP_SERVER_API_KEY`** (uma chave global de ambiente).
- Também existem **servidores MCP externos** cadastrados (`apps/api/src/mcp/*`) com credenciais cifradas — fluxo diferente deste pedido.
- **Problema:** não há como cada **conta (usuário)** criar/revogar **API keys** próprias para usar como método de autenticação. Além disso, o MCP exposto não aceita **Bearer token** via API key de usuário.

Arquivos/workspaces afetados (esperado na implementação): `apps/api` (auth, mcp-server, Prisma/migrações), `apps/web` (tela/fluxo para gerenciar API keys), docs `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md` conforme necessário. Itens **Alvo** não devem ser assumidos (ver `ARCHITECTURE.md`).

## 2. Objetivo

Permitir que cada **usuário autenticado (conta)** **crie e revogue** API keys pessoais, exibindo o valor **apenas uma vez** na criação, e permitir que o **MCP exposto** (`/mcp`) aceite autenticação por **API key** no formato **`Authorization: Bearer <api_key>`** (além do método atual), validando contra as keys armazenadas. Resultados verificáveis por critérios de aceite (seção 11).

## 3. Escopo

### 3.1 Inclui

- Modelo de dados para **API keys por usuário** (conta), com armazenamento seguro (**somente hash**) e metadados (nome/rótulo opcional, datas, status de revogação/expiração).
- **Endpoints REST** (autenticados por JWT/cookie do usuário, mesmo modelo do `AuthGuard`) para:
  - listar API keys do usuário (sem expor o segredo);
  - criar API key (retorna o segredo **uma única vez** no momento da criação);
  - revogar API key (invalidar uso futuro).
- **Limite** de **até 10 API keys ativas/não revogadas por usuário** (conforme decisão registrada).
- **Expiração** das API keys: **15 minutos** a partir da criação (valor padrão/definido nesta spec; ver Q&As). Após expiração, a key não pode autenticar.
- **Revogação** implementada como **desativação/revogação persistida** (`revokedAt` ou equivalente) — a key deixa de ser válida; decisão detalhada nas Q&As (default: marcar como revogada).
- Ajuste do **MCP exposto** (`McpApiKeyGuard`/fluxo do `/mcp`) para aceitar **ambos**:
  - método atual: header **`x-api-key`** comparado a **`MCP_SERVER_API_KEY`** (env), quando configurado; **e**
  - **`Authorization: Bearer <api_key>`** validado contra API keys válidas (não revogadas, não expiradas, pertencentes a um usuário válido) do banco.
- **UI no web** (Apps Studio) para o usuário listar, criar (com cópia do segredo exibido uma vez) e revogar suas API keys.
- Documentação mínima em `.docs/DEVELOPMENT.md` e/ou `.docs/ARCHITECTURE.md` sobre o novo método de autenticação do MCP exposto (e menção às API keys por conta), sem expor segredos em repositório.

### 3.2 Não inclui

- API keys com **escopos/permissões granulares** (nesta entrega a key herda **todas as permissões do dono** no contexto em que for aceita).
- Renovação/rotação automática de keys; endpoint dedicado de “rotate” separado do fluxo criar+revogar (pode ser spec futura).
- Autenticação de todas as rotas REST da API por API key (fora do escopo deste ajuste do MCP exposto), salvo decisão explícita em Q&As — **foco principal**: MCP exposto em `/mcp` aceitar Bearer via API key; demais usos ficam para evolução futura, a menos que especificado.
- Integração das API keys com **servidores MCP externos** (cadastro em `mcp_servers`) — permanece como está.
- Compartilhamento de keys entre contas ou “chaves de organização”.
- Auditoria avançada (histórico detalhado de uso além de campos mínimos como `lastUsedAt`, se adotado) além do necessário para funcionamento básico.

## 4. Personas e fluxos principais

- **Persona:** usuário autenticado (dono da conta) que usa a plataforma web e/ou integra clientes MCP ao `/mcp`.
- **Fluxo A — Criar API key (web/API):** usuário autenticado acessa gestão de API keys → informa nome/rótulo (opcional, se definido) → cria → sistema gera segredo, armazena apenas hash + metadados → **exibe o segredo uma única vez** na tela/resposta → usuário copia.
- **Fluxo B — Listar API keys:** usuário vê lista (nome, criada em, expira em, status: ativa/revogada/expirada) **sem** o segredo.
- **Fluxo C — Revogar API key:** usuário revoga uma key → key passa a ser inválida para autenticação futura (imediato após persistência).
- **Fluxo D — Autenticar no MCP exposto:** cliente envia `Authorization: Bearer <api_key>` (ou ainda `x-api-key` com env, se mantido) → servidor valida: se Bearer, busca hash correspondente, verifica não revogada, não expirada, usuário associado válido → permite acesso ao `/mcp`; caso contrário retorna 401 com mensagem genérica (sem vazar detalhes).
- **Erros principais:** tentativa de criar além do limite (10), key expirada/revogada/inexistente no uso, envio de ambos/nenhum método válido conforme política adotada.

## 5. Requisitos funcionais

- **RF-01:** O sistema deve permitir que um usuário autenticado **liste** suas API keys (somente metadados, nunca o valor em claro após criação).
- **RF-02:** O sistema deve permitir que um usuário autenticado **crie** uma API key, respeitando o limite de **no máximo 10** API keys “utilizáveis” por conta no momento da criação (definição exata: contagem de keys não revogadas e não expiradas, ou política definida na implementação; deve ser documentada nas Q&As/decisão — ver RN).
- **RF-03:** Na criação, o sistema deve retornar o **segredo da API key uma única vez**; após isso, não deve ser recuperável.
- **RF-04:** O sistema deve permitir que o usuário **revogue** uma API key de sua propriedade; após revogação, qualquer requisição autenticada por essa key deve ser rejeitada.
- **RF-05:** API keys devem ter **expiração padrão de 15 minutos** a partir do momento da criação, configurável via `API_KEY_TTL_MINUTES` (revisão 2026-12-04: TTL configurável por env para viabilizar clientes MCP de longa duração, mantendo 15 min como padrão). Requisições com key expirada devem ser rejeitadas.
- **RF-06:** O **MCP exposto** (`/mcp`) deve aceitar autenticação via **`Authorization: Bearer <api_key>`** válida (hash bate, não revogada, não expirada, dono válido).
- **RF-07:** O **MCP exposto** deve continuar aceitando o método atual **`x-api-key`** com **`MCP_SERVER_API_KEY`** (env), quando aplicável (ambos aceitos conforme decisão).
- **RF-08:** A interface web deve oferecer telas/componentes para **listar, criar e revogar** API keys do usuário (escopo mínimo funcional).
- **RF-09:** Falhas de autenticação no MCP devem retornar resposta de erro **genérica** (sem expor se a key existe, se expirou, etc., alinhado ao comportamento atual).

## 6. Regras de negócio

- **RN-01 (titularidade):** Toda API key pertence a exatamente um **usuário** (`User`). Um usuário não pode listar nem revogar keys de outro.
- **RN-02 (limite):** Máximo de **10** API keys **utilizáveis** por usuário. Considera-se **utilizável** uma key com `revokedAt IS NULL` e `expiresAt > agora` (no momento da criação). Keys expiradas ou revogadas **não** contam para esse limite. A implementação deve aplicar essa contagem de forma atômica/consistente quando viável.
- **RN-03 (armazenamento):** O segredo da API key **não** é armazenado em texto claro; armazena-se **hash SHA-256** (hex ou base64url, definido na implementação) do segredo completo. Pode-se armazenar um **prefixo** visível (ex.: 8–12 caracteres do início) apenas para identificação na UI; o prefixo **não** substitui a validação pelo hash.
- **RN-04 (exibição única):** O valor em claro da key é retornado **somente** na resposta de criação (`POST`). Qualquer endpoint de listagem retorna apenas metadados.
- **RN-05 (expiração):** `expiresAt = createdAt + TTL`, onde `TTL = API_KEY_TTL_MINUTES` (minutos; padrão **15**; valores ausentes/inválidos caem no padrão). Após esse instante, a key é inválida mesmo que não revogada.
- **RN-06 (revogação):** Revogar define `revokedAt = now()`; keys com `revokedAt` não nulo nunca autenticam.
- **RN-07 (escopo):** API key autenticada no contexto do MCP exposto concede o mesmo nível de acesso que o **dono** teria para as operações expostas por `/mcp` (tools atuais), sem escopos granulares.
- **RN-08 (precedência no MCP):** Se a requisição ao `/mcp` enviar **`Authorization: Bearer <api_key>`**, o servidor deve **validar primeiro** essa API key (hash, não revogada, não expirada, usuário válido). Se o Bearer estiver **presente mas inválido** (qualquer falha de validação), a requisição deve retornar **401** (não fazer fallback para `x-api-key` do ambiente). O header **`x-api-key`** (env `MCP_SERVER_API_KEY`) é aceito **apenas** quando **não** houver um Bearer a ser validado com sucesso? **Decisão:** aceitar `x-api-key` como método alternativo quando **nenhum** Bearer válido for fornecido; se Bearer for enviado e falhar, **401**. (Ou seja: Bearer tem precedência de tentativa; falha de Bearer é erro.)

## 7. Modelo de dados

Proposta inicial (ajustável na implementação, seguindo convenções do Prisma/projeto):

- **Tabela `api_keys`** (exemplo):
  - `id` (UUID, PK)
  - `user_id` (FK → `users.id`, NOT NULL, `ON DELETE CASCADE`)
  - `name` (string, opcional, até 100 caracteres) — rótulo definido pelo usuário
  - `key_hash` (string, NOT NULL, **único**) — hash SHA-256 do segredo (formato a definir: hex ou base64url)
  - `key_prefix` (string, opcional, ex.: 8–12 caracteres) — somente para exibição na UI
  - `created_at` (timestamptz, NOT NULL, default now)
  - `expires_at` (timestamptz, NOT NULL) — `created_at + 15 minutos`
  - `revoked_at` (timestamptz, NULL)
  - `last_used_at` (timestamptz, NULL, opcional)
- **Índices sugeridos:** `user_id`; `key_hash` único; opcional índice composto para validação rápida (ex.: por `key_hash` já cobre).
- **Migrações:** criar tabela, FKs e constraints; nunca registrar o segredo em claro em logs ou migrações.

## 8. Contratos/API

### 8.1 Gestão de API keys (usuário autenticado, JWT/cookie)

- `GET /api-keys` (ou `GET /auth/api-keys`) — lista keys do usuário autenticado. **200** com array de objetos **sem** `key_hash`/segredo (campos: `id`, `name`, `keyPrefix`, `createdAt`, `expiresAt`, `revokedAt`, `status` derivado).
- `POST /api-keys` — cria key. Body sugerido: `{ "name": "string opcional" }`. **201** com `{ id, name, keyPrefix, createdAt, expiresAt, secret }` onde **`secret` é exibido uma única vez**. **409/422** se limite de 10 atingido ou validação falhar.
- `DELETE /api-keys/:id` ou `POST /api-keys/:id/revoke` — revoga key do usuário. **204** (ou **200**) se sucesso; **404** se não existir ou não pertencer ao usuário; **409** se já revogada (opcional).

Erros no formato padrão do projeto (ver filtro global). Mensagens em pt-BR quando aplicável à API pública da app.

### 8.2 MCP exposto (`/mcp`)

- **Aceitar (em ordem de avaliação):**
  1. Se o header **`Authorization: Bearer <token>`** estiver presente, validar como **API key de usuário** (hash, não revogada `revokedAt == null`, não expirada `expiresAt > agora`, usuário existente/válido). Se válido → autorizar. Se **inválido/revogado/expirada** → **401** (sem fallback para `x-api-key`).
  2. Caso **não** haja Bearer utilizável para tentativa válida, aceitar **`x-api-key: <valor>`** igual a **`MCP_SERVER_API_KEY`** (env), quando configurado → autorizar; caso contrário → **401**.
- **401** sempre com mensagem/corpo **genérico** (ex.: não indicar se a key existe/expirou/revogou), alinhado ao comportamento atual.
- O comportamento funcional das tools MCP (`agents_list`, `agents_create`, `agents_update`) permanece o mesmo após autenticação bem-sucedida.

## 9. Arquitetura e organização

- Seguir padrões do monorepo: `apps/api` em camadas `interface` / `application` / `domain` / `infrastructure`, ESM com imports `.js`.
- **API keys (backend):** preferencialmente um módulo/slice dedicado em `apps/api/src/api-keys/*` (ou equivalente coerente com o projeto) contendo: repositório Prisma, use-cases (`create`, `list`, `revoke`, `validateForMcp`/equivalente), serviço de geração e hash (SHA-256). Alternativa aceitável: integrar em `auth`, desde que as responsabilidades fiquem claras; a escolha final deve ser registrada no plano de implementação.
- **MCP exposto:** evoluir `McpApiKeyGuard` (ou fluxo equivalente em `mcp-server`) para implementar a precedência da seção 8.2 (Bearer primeiro; se Bearer presente e inválido → 401; senão tentar `x-api-key` env). O contexto do usuário autenticado por API key pode ser anexado ao request para uso futuro, mas **não é obrigatório** para esta entrega além da autenticação do endpoint.
- **Web:** feature em `apps/web/src/features/api-keys` (sugestão) com API client, hooks TanStack Query, formulários Zod + react-hook-form, UI em pt-BR seguindo `frontend-design`/`web-design-guidelines` quando implementado.

## 10. Requisitos não funcionais

- **Segurança:** nunca logar segredos em claro; comparar hashes de forma segura (evitar timing attacks onde viável); segredos gerados com CSPRNG.
- **Performance:** validação de Bearer no MCP deve ser eficiente (lookup por hash/index).
- **Observabilidade:** logs de falhas de autenticação sem dados sensíveis; opcional `lastUsedAt`.
- **Compatibilidade:** clientes existentes usando `x-api-key` + `MCP_SERVER_API_KEY` continuam funcionando durante/ após a transição (ambos aceitos).
- **Documentação:** atualizar `.docs/DEVELOPMENT.md` (variáveis, como usar Bearer no MCP) e `.docs/ARCHITECTURE.md` se mudar o estado do MCP exposto.

## 11. Critérios de aceite

- **CA-01:** Usuário autenticado consegue criar uma API key via API; a resposta inclui o segredo em claro **apenas** nessa criação.
- **CA-02:** `GET` de listagem não retorna o segredo em claro; retorna metadados (incluindo nome, prefixo se houver, `createdAt`, `expiresAt`, `revokedAt` e status derivado).
- **CA-03:** Não é possível criar mais de **10** API keys **utilizáveis** por usuário (RN-02); tentativa retorna erro adequado (ex.: 409 ou 422, padrão do projeto).
- **CA-04:** API key criada expira conforme `API_KEY_TTL_MINUTES` (padrão **15 minutos**: `expiresAt = createdAt + 15 min`); após expirar, `Authorization: Bearer <key>` é rejeitado com **401** genérico.
- **CA-05:** Usuário consegue revogar uma API key sua; após revogar, `Authorization: Bearer <key>` é rejeitado com **401** genérico.
- **CA-06:** Usuário **não** consegue revogar/listar key de outro usuário (resposta **404** ou equivalente, sem confirmar existência indevida além do padrão do projeto).
- **CA-07:** Se `Authorization: Bearer <api_key>` estiver presente e for **válida** (não revogada, não expirada, usuário válido), `POST/ALL /mcp` autoriza e executa normalmente as tools expostas.
- **CA-08:** Se o Bearer estiver presente mas **inválido/revogado/expirado**, `POST/ALL /mcp` retorna **401** (sem tentar `x-api-key` do env como fallback).
- **CA-09:** Se **não** houver Bearer válido na requisição, o sistema pode aceitar `x-api-key` igual a `MCP_SERVER_API_KEY` (env) quando configurado; caso contrário ou se nenhum método válido → **401** genérico.
- **CA-10:** Requisições ao `/mcp` sem qualquer credencial válida retornam **401** genérico.
- **CA-11:** UI web permite listar, criar (exibindo segredo uma vez com opção de copiar) e revogar API keys, com estados de loading/erro e mensagens em pt-BR.
- **CA-12:** Portões de `.docs/QA.md` relevantes rodados (lint, check-types, testes afetados) sem regressões introduzidas.

## 12. Testes e QA

- **API (apps/api):** testes unitários para geração/hash/validação de API key, use-cases de create/list/revoke e regras (limite 10, expiração 15 min, revogação, titularidade). Testes e2e para endpoints de API keys e para `/mcp` aceitando Bearer válido/inválido/expirado e ainda aceitando `x-api-key` env (quando aplicável). Seguir padrões Vitest existentes.
- **Web (apps/web):** testes de componentes/hooks para a UI de API keys (mock MSW) conforme padrão do projeto, se aplicável.
- **QA manual:** documentar passos (criar key, copiar, chamar `/mcp` com Bearer, revogar, tentar usar de novo, testar `x-api-key` legado).
- Portões: executar `bun run lint`, `bun run check-types`, `bun run format`, testes dos workspaces tocados e `bun run build` conforme `.docs/QA.md`.

## 13. Riscos e dependências

- **Risco:** o TTL padrão de **15 minutos** é propositalmente curto (decisão confirmada). Para integrações de longa duração (ex.: OpenCode), configurar `API_KEY_TTL_MINUTES` no `.env` (revisão 2026-12-04).
- **Risco:** precedência definida (Bearer primeiro; se Bearer enviado e inválido → 401, sem fallback para env) pode surpreender clientes que enviam ambos — documentar claramente em `.docs/DEVELOPMENT.md`.
- **Risco:** vazamento de segredo se exibido em logs, erros ou armazenado incorretamente — mitigação: armazenar apenas hash, nunca logar segredo, resposta de criação controlada e exibição única na UI.
- **Dependência:** UX (nome/label da key, formato de cópia), relógio do servidor para `expiresAt`.
- **Item Alvo:** `ARCHITECTURE.md` não menciona API keys como implementado; ao implementar, atualizar docs.

## 14. Decisões e Q&As

- **Q1 (conta):** API keys são por **usuário (User)** autenticado via sistema atual. **Decisão:** sim.
- **Q2 (gerenciamento/API+UI):** Há endpoints REST e **UI web** para gerenciar API keys. **Decisão:** sim.
- **Q3 (formato/segurança):** Gerar segredo aleatório com CSPRNG, prefixo legível (ex.: `ak_`), exibir **uma única vez**; armazenar **hash SHA-256** do segredo (formato definido na implementação, ex.: hex/base64url); opcionalmente armazenar prefixo para UI. **Decisão:** conforme RN-03.
- **Q4 (escopo):** API key herda **todas as permissões do dono** no contexto aceito (foco: autenticação no MCP exposto). **Decisão:** sim.
- **Q5 (expiração):** **15 minutos** a partir da criação (`expiresAt = createdAt + 15 min`). **Decisão:** confirmada pelo usuário (refino em 2026-03-06).
- **Q6 (MCP):** Aceitar **`Authorization: Bearer <api_key>`** e **manter** `x-api-key` + `MCP_SERVER_API_KEY` (ambos), com precedência definida em RN-08/seção 8.2. **Decisão:** sim.
- **Q7 (revogação):** **Revogação persistida** via `revokedAt` (soft revoke); keys revogadas nunca autenticam. **Decisão:** confirmada.
- **Q8 (limite):** **10 API keys utilizáveis** por usuário (RN-02). **Decisão:** sim.
- **P1 (precedência, refino 2026-03-06):** Se `Authorization: Bearer` estiver presente, validar Bearer primeiro; se Bearer presente e inválido/revogado/expirado → **401** (sem fallback para `x-api-key`). `x-api-key` é usado apenas quando não há Bearer utilizável para autenticar por Bearer. **Decisão:** aceita (default proposto pelo time).
- **P2 (TTL, refino 2026-03-06):** TTL é **15 minutos**. **Decisão:** confirmada.
- **P3 (TTL configurável, 2026-12-04):** TTL passa a ser lido de `API_KEY_TTL_MINUTES` (minutos), mantendo **15** como padrão; necessário para clientes MCP de longa duração como o OpenCode. **Decisão:** aprovada pelo usuário (opção "TTL configurável por env").

## 15. Referências

- `.docs/ARCHITECTURE.md` (seções Auth/MCP atuais)
- `.docs/BUSNIESS.md` (MCP servidores externos vs MCP exposto)
- `.docs/RULES.md`, `.docs/QA.md`
- Código: `apps/api/src/auth/*`, `apps/api/src/mcp-server/*`
- ADRs relacionados a MCP (se houver, ex.: ADR 0004)
