---
title: Configuração de servidores MCP (cliente)
status: concluída
created: 2026-11-24
updated: 2026-11-25
owner: a definir
type: feature
---

# Configuração de servidores MCP (cliente)

## 1. Contexto e problema

A plataforma permite criar, executar e verificar agentes, e conversar com eles pela aba **Chat** (`003-agent-chat.md`), mas **não existe nenhuma integração com MCP** no repositório — apenas menções em documentação/skills. O `AgentConfig.settings` (JsonB) hoje é repassado como opções numéricas/booleanas ao `ChatOllama`, não como ferramentas.

Para "conectar qualquer IA/servidor" é preciso primeiro **cadastrar e validar conexões MCP remotas**. Essa validação não pode depender do modelo: o Ollama Cloud configurado no ambiente respondeu `402 Payment Required` (conta sem créditos), o que impediria qualquer fluxo que exigisse geração de linguagem.

Workspaces afetados: `apps/api` (nova slice `mcp`, migração, variáveis de ambiente) e `apps/web` (nova rota no console, cliente HTTP, MSW). Itens da seção "Alvo" do `.docs/ARCHITECTURE.md` que **não existem** e ficam de fora: function calling/ferramentas no chat, exposição da API como servidor MCP e autenticação.

## 2. Objetivo

Permitir que um operador cadastre, edite, exclua e **teste** conexões com servidores MCP remotos (HTTP/SSE) direto pelo console, com credenciais cifradas e nunca devolvidas pela API, sem depender de LLM.

Métrica de sucesso: ao clicar em **Testar**, a aplicação apresenta a lista de `tools` (`name` e `description`) reportada pelo servidor, ou uma mensagem de erro acionável — sem vazar segredos em logs ou respostas.

## 3. Escopo

### 3.1 Inclui

- Nova slice `mcp` no `apps/api`, em camadas `interface`/`application`/`domain`/`infrastructure`.
- Tabela `mcp_servers` (escopo global) com migração Prisma.
- CRUD de servidores: criar, listar, consultar, editar e excluir.
- Campo de credencial cifrado em repouso (AES-256-GCM) e mascarado nas respostas.
- Integração com cliente MCP oficial via `@modelcontextprotocol/client`, suportando os transportes `SSE` e `STREAMABLE_HTTP`.
- Endpoint de teste que faz `initialize` + `tools/list` e devolve as ferramentas descobertas.
- Nova rota no console web com formulário, lista, ações e estado de teste, incluindo handlers MSW para modo mock.
- Validação Zod, mapeamento de erros de domínio, testes unitários/e2e e de UI.
- Atualização de `.specs/INDEX.md`, `.docs/ARCHITECTURE.md`, `.docs/BUSNIESS.md`, `.env.example` e ADR.

### 3.2 Não inclui

- Expor a aplicação como **servidor MCP** (tools para IAs externas) — próxima spec.
- Vínculo entre servidores MCP e agentes (`agent_id` na tabela) — próxima spec.
- Uso de ferramentas MCP pelo chat / function calling — próxima spec.
- Transporte `stdio` (execução de processos locais no backend).
- Fluxo OAuth dinâmico; autenticação é token/header estático.
- "Agente configurador" com LLM que interpreta pedidos em linguagem natural.
- Autenticação/autorização de usuários, multi-tenancy ou compartilhamento.
- Persistência/histórico das tools descobertas, health check periódico ou reconexão automática.
- Paginação da listagem de servidores (volume esperado é pequeno).

## 4. Personas e fluxos principais

**Persona:** operador interno do console (sem login, conforme a spec 002).

### Fluxo principal — cadastrar e testar

1. Operador abre a rota **MCP** no console e vê a lista de servidores (ou o estado vazio).
2. Clica em **Novo servidor** e informa nome, descrição, transporte (`SSE` ou `STREAMABLE_HTTP`), URL e, opcionalmente, token/headers.
3. Salva: a API valida os campos, cifra as credenciais e persiste o servidor.
4. Clica em **Testar** na linha do servidor: a API conecta via transporte escolhido, executa `initialize` e `tools/list`.
5. A UI exibe nome e descrição das tools retornadas, com o tempo da operação.
6. Operador pode editar (inclusive trocar a credencial) ou excluir o servidor.

### Fluxos alternativos

- **Nome duplicado:** API responde `409`; o formulário destaca o campo nome.
- **URL inválida ou esquema diferente de http(s):** API responde `400`.
- **Servidor offline/timeout:** teste responde `502` com mensagem acionável; a UI mantém o servidor salvo e mostra o erro.
- **Credencial inválida (401/403 no handshake):** teste responde `502` com mensagem que não revela o token.
- **Servidor sem tools:** teste termina com sucesso e lista vazia, com estado "Nenhuma ferramenta exposta".
- **Chave de cifragem ausente:** API falha no bootstrap com mensagem objetiva (fail-fast), sem iniciar em estado inseguro.

## 5. Requisitos funcionais

- **RF-01** — Criar servidor MCP com nome, descrição, transporte, URL e credenciais opcionais.
- **RF-02** — Listar servidores MCP globais em ordem alfabética por nome, sem devolver credenciais.
- **RF-03** — Consultar um servidor por id, sem devolver credenciais.
- **RF-04** — Editar nome, descrição, transporte, URL e credenciais de um servidor existente.
- **RF-05** — Excluir um servidor por id.
- **RF-06** — Cifrar credenciais em repouso com AES-256-GCM antes de persistir.
- **RF-07** — Permitir atualizar credenciais sem precisar reenviar o valor antigo (sentinela `****` mantém o valor atual).
- **RF-08** — Conectar ao servidor usando o transporte cadastrado e executar `initialize` + `tools/list` no teste.
- **RF-09** — Devolver as tools com `name` e `description` quando o teste succeed.
- **RF-10** — Limpar o teste a 10 segundos e transformar falhas em erro acionável, sem expor detalhes da credencial.
- **RF-11** — Expor a rota **MCP** no console com lista, formulário, ações de editar/excluir/testar e estados de vazio/carregando/erro/sucesso.
- **RF-12** — Cobrir o contrato no MSW (modo mock), incluindo o teste com lista de tools simulada.
- **RF-13** — Mapear erros de domínio para o formato de erro padrão do NestJS.

## 6. Regras de negócio

- **RN-01** — `name` é obrigatório, único (case-insensitive) e limitado a 120 caracteres após `trim`.
- **RN-02** — `description` é opcional, até 500 caracteres; vazio vira `null`.
- **RN-03** — `transport` é obrigatório e limitado a `SSE` | `STREAMABLE_HTTP`.
- **RN-04** — `url` é obrigatória, absoluta e usa apenas os esquemas `http` ou `https`.
- **RN-05** — A aplicação não segue redirecionamentos para esquema diferente de `http`/`https`.
- **RN-06** — Credenciais são opcionais e, quando presentes, são um objeto `{ authorizationToken?: string, headers?: Record<string,string> }` cifrado como um único blob.
- **RN-07** — Nenhum campo de credencial é retornado por qualquer endpoint; respostas expõem apenas `hasCredentials: boolean`.
- **RN-08** — No `PATCH`, omitir `credentials` ou enviar `null`/`****` preserva o valor atual; enviar um objeto substitui; enviar `{}` remove.
- **RN-09** — O teste não altera o servidor persistido e não persiste as tools descobertas.
- **RN-10** — Servidor inexistente em consulta/edição/exclusão/teste retorna `404`.
- **RN-11** — Falha de conexão, handshake, autenticação ou `tools/list` retorna `502` com código `MCP_CONNECTION_FAILED`.
- **RN-12** — Exclusão é definitiva (sem soft delete) e não afeta agentes ou conversas.
- **RN-13** — Não há autenticação nesta entrega; a API é interna.
- **RN-14** — A chave `MCP_ENCRYPTION_KEY` (base64 de 32 bytes) é obrigatória; ausência impede o bootstrap do módulo MCP.

## 7. Modelo de dados

### 7.1 `mcp_servers`

| Coluna                   | Tipo            | Nulo | Default             | Regra                                     |
| ------------------------ | --------------- | ---- | ------------------- | ----------------------------------------- |
| `id`                     | `uuid`          | não  | `gen_random_uuid()` | PK                                        |
| `name`                   | `varchar(120)`  | não  | —                   | Único case-insensitive                    |
| `description`            | `varchar(500)`  | sim  | `null`              | —                                         |
| `transport`              | `mcp_transport` | não  | —                   | `SSE` \| `STREAMABLE_HTTP`                |
| `url`                    | `varchar(2048)` | não  | —                   | http(s) absoluta                          |
| `credentials_ciphertext` | `bytea`         | sim  | `null`              | AES-GCM: nonce(12) + tag(16) + ciphertext |
| `created_at`             | `timestamptz`   | não  | `now()`             | —                                         |
| `updated_at`             | `timestamptz`   | não  | `now()`             | —                                         |

Índices: PK `id`; índice único em `lower(name)`; índice em `created_at`.

### 7.2 Enum

- `mcp_transport`: `SSE`, `STREAMABLE_HTTP` (mapeado como `mcp_transport`).

### 7.3 Migração

- Nova migração Prisma cria o enum e a tabela; nenhuma tabela existente é alterada.
- `MCP_ENCRYPTION_KEY` é documentada em `apps/api/.env.example` (sem valor real).

## 8. Contratos/API

Base interna: `http://localhost:8080`. Sem autenticação. Formato de erro padrão do NestJS:

```json
{
  "statusCode": 502,
  "message": ["Não foi possível conectar ao servidor MCP."],
  "error": "Bad Gateway"
}
```

### 8.1 `GET /mcp-servers`

`200`:

```json
{
  "data": [
    {
      "id": "uuid",
      "name": "GitHub",
      "description": "Repositórios e issues",
      "transport": "STREAMABLE_HTTP",
      "url": "https://mcp.example.com/mcp",
      "hasCredentials": true,
      "createdAt": "2026-11-24T12:00:00.000Z",
      "updatedAt": "2026-11-24T12:00:00.000Z"
    }
  ]
}
```

### 8.2 `POST /mcp-servers`

```json
{
  "name": "GitHub",
  "description": "Repositórios e issues",
  "transport": "STREAMABLE_HTTP",
  "url": "https://mcp.example.com/mcp",
  "credentials": {
    "authorizationToken": "secret",
    "headers": { "X-Tenant": "acme" }
  }
}
```

- `201` → servidor criado (mesmo shape de `GET`, sem credenciais).
- `400` → payload inválido; `409` → nome duplicado.

### 8.3 `GET /mcp-servers/:id`

- `200` → mesmo shape de item; `404` → inexistente.

### 8.4 `PATCH /mcp-servers/:id`

- Corpo parcial com os mesmos campos; `credentials` segue RN-08.
- `200` → servidor atualizado; `400` → inválido; `404` → inexistente; `409` → nome duplicado.

### 8.5 `DELETE /mcp-servers/:id`

- `204` sem corpo; `404` → inexistente.

### 8.6 `POST /mcp-servers/:id/test`

- `200`:

```json
{
  "serverId": "uuid",
  "transport": "STREAMABLE_HTTP",
  "durationMs": 342,
  "tools": [
    { "name": "list_issues", "description": "Lista issues do repositório" }
  ]
}
```

- `404` → inexistente; `502` (`MCP_CONNECTION_FAILED`) → falha de conexão/handshake/autenticação/`tools/list`/timeout.

## 9. Arquitetura e organização

```
apps/api/src/mcp/
├── mcp.module.ts
├── domain/
│   ├── mcp-server.ts                 # entidade + tipos de transporte/credencial
│   ├── mcp-server.repository.ts      # porta de persistência
│   ├── credential-cipher.ts          # porta de cifragem
│   └── mcp-client.ts                 # porta: connect + listTools
├── application/
│   ├── use-cases/                    # criar, listar, obter, atualizar, excluir, testar
│   └── errors.ts                     # erros de domínio
├── infrastructure/
│   ├── prisma-mcp-server.repository.ts
│   ├── aes-gcm-credential-cipher.ts
│   └── sdk-mcp-client.ts             # @modelcontextprotocol/client
└── interface/http/
    ├── mcp-servers.controller.ts
    ├── schemas.ts                    # Zod
    └── presenter.ts                  # converte para DTO sem credenciais
```

Regras de dependência (iguais às demais slices): `domain` e `application` não importam NestJS, Prisma, Zod, Node `crypto` nem o SDK; `interface/http` valida com Zod e chama os use-cases; `infrastructure` implementa as portas. Imports relativos terminam em `.js`. `McpModule` registra as portas e lê `MCP_ENCRYPTION_KEY` no bootstrap (fail-fast).

## 10. Requisitos não funcionais

- **Segurança:** AES-256-GCM com nonce aleatório por escrita; nada de credencial em logs, mensagens de erro ou respostas; chave fora do repositório; validação de URL para reduzir SSRF.
- **Confiabilidade:** timeout de 10s por teste; falha do servidor não derruba a API; erros traduzidos para `502` acionável.
- **Performance:** volume interno pequeno; listagem sem paginação; uma conexão por teste, fechada ao final.
- **i18n:** mensagens e interface em pt-BR.
- **Acessibilidade:** formulário com labels, foco visível, estados de erro anunciados, contraste do tema existente.
- **Observabilidade:** log de teste apenas com `serverId`, transporte, duração e resultado (`ok`/`failed`), sem URL completa se ela contiver segredos.

## 11. Critérios de aceite

- **CA-01** — `POST /mcp-servers` cria e `GET /mcp-servers` lista o servidor, sem nenhum campo de credencial na resposta.
- **CA-02** — `PATCH` altera campos e troca/remove credenciais conforme RN-08; `****` preserva o valor cifrado anterior.
- **CA-03** — `GET/:id` e `DELETE/:id` respectivamente retornam e removem o servidor; id inexistente retorna `404`.
- **CA-04** — Nome duplicado (inclusive divergência de caixa) retorna `409`; payload inválido retorna `400`.
- **CA-05** — Credencial cifrada no banco: inspeção direta da coluna não revela o token em claro.
- **CA-06** — `POST /:id/test` contra um servidor MCP HTTP/SSE disponível retorna `200` com `tools` contendo `name` e `description`.
- **CA-07** — Servidor offline, credencial inválida ou timeout retornam `502` com mensagem que não contém o segredo.
- **CA-08** — A rota **MCP** no console permite criar, listar, editar, excluir e testar, exibindo as tools ou o erro.
- **CA-09** — Modo mock (MSW) cobre CRUD e teste com lista de tools simulada.
- **CA-10** — Testes unitários/e2e e portões de QA (`lint`, `check-types`, `format`, `test`, `build`) passam.
- **CA-11** — Documentação, roadmap, `.env.example` e ADR atualizados.

## 12. Testes e QA

### Unitários (`apps/api`)

- Use-cases de CRUD com repositório fake (sucesso, `404`, `409`, `400`).
- Cifragem/descriptografia AES-GCM (round-trip, nonce diferente por escrita, payload inválido).
- Use-case de teste com `McpClientPort` fake (tools retornadas, lista vazia, falha de conexão, timeout).
- Presenter: garantir que nenhuma credencial aparece na resposta.

### E2E (`apps/api`)

- Fluxo CRUD completo com PostgreSQL de teste (`DATABASE_URL_E2E`) e cliente MCP fake injetado.
- Casos `400`, `404`, `409`, `502`.
- Sem dependência de servidor MCP real.

### Web (`apps/web`)

- Cliente/hook MCP (fetch, estados, erro de teste).
- Tela **MCP**: vazio, listagem, formulário, edição, teste com tools e teste com erro.
- Handlers MSW para todos os endpoints, incluindo streaming não é necessário nesta spec.

### Portões

```sh
bun run lint
bun run check-types
bun run format
bun run --filter=api test
bun run --filter=api test:e2e
bun run --filter=web test
bun run build
```

### Passos manuais

1. Subir API e web; abrir `/mcp` e criar um servidor com `transport=STREAMABLE_HTTP` apontando para um servidor MCP real.
2. Clicar em **Testar** e conferir a lista de tools exibida.
3. Inspecionar `mcp_servers.credentials_ciphertext` no Postgres e confirmar que o token não aparece em claro.
4. Editar com `****` no campo de token e confirmar que o teste continua funcionando.

## 13. Riscos e dependências

- **Dependência nova:** `@modelcontextprotocol/client` precisa ser instalado; confirmar versão compatível com Node 24/ESM antes de codar.
- **SSRF:** a URL é fornecida pelo usuário e o backend a acessa; validar esquema, bloquear redirecionamento entre esquemas e considerar bloqueio de rede privada fora de dev.
- **Sem autenticação:** qualquer cliente interno pode gerenciar servidores; mitigação atual é cifragem em repouso + mascaramento na API.
- **Chave de cifragem:** se `MCP_ENCRYPTION_KEY` for perdida, credenciais cifradas não podem ser recuperadas; documentar rotação como nova versão/valores.
- **OAuth:** servidores que exigem fluxo OAuth 2.1 não são suportados nesta entrega (token estático).
- **Ollama Cloud 402:** não bloqueia esta spec — nenhum fluxo depende de LLM.
- **Exposição como servidor MCP:** intencionalmente adiada; registrar em `.docs/ARCHITECTURE.md` como "Alvo" para a próxima spec.

## 14. Decisões e Q&As

### Entrevista (`feature-concept`)

1. **Direção do MCP:** ambos os sentidos desejados (consumir servidores externos e expor a API como servidor), mas a exposição fica para depois.
2. **O que é o "agente":** uma área de configuração no painel (CRUD), não um registro de agente com LLM.
3. **Dependência de LLM:** híbrida — CRUD/teste funcionam sempre; o agente configurador com IA é acelerador opcional em entrega futura.
4. **Escopo do MVP:** CRUD + teste de conexão.
5. **Transportes:** HTTP/SSE remoto; `stdio` fora do escopo.
6. **Teste:** `tools/list`, mostrando nome e descrição das ferramentas.
7. **Lado servidor:** fica para a próxima spec.
8. **Credenciais:** cifrar em repouso e mascarar nas respostas.
9. **Escopo dos dados:** servidores globais, sem vínculo por agente.

### Defaults aceitos

- `name` único case-insensitive; `description` até 500 caracteres.
- URL absoluta `http(s)`; sem redirecionamento para outro esquema; timeout de teste de 10s.
- Tools descobertas não são persistidas.
- `MCP_ENCRYPTION_KEY` obrigatória (fail-fast), AES-256-GCM com nonce por escrita.
- Resposta de listagem sem paginação; sentinela `****` para manter credencial no `PATCH`.
- Nova rota `/mcp` no console, com link na navegação existente.

## 15. Referências

- [`.docs/ARCHITECTURE.md`](../.docs/ARCHITECTURE.md) — stack, slices existentes e itens "Alvo".
- [`.docs/RULES.md`](../.docs/RULES.md) e [`.docs/QA.md`](../.docs/QA.md) — processo e portões.
- [`.docs/BUSNIESS.md`](../.docs/BUSNIESS.md) — domínio de agentes.
- [`.specs/003-agent-chat.md`](./003-agent-chat.md) — padrão de slice, contratos e Q&As.
- [`.specs/web-agents-console.md`](./web-agents-console.md) — padrão do console e modo mock.
- [`apps/api/AGENTS.md`](../apps/api/AGENTS.md) — `@nestjs/mcp` (somente para a spec futura de exposição).
- [Model Context Protocol — SDK TypeScript](https://github.com/modelcontextprotocol/typescript-sdk).
- [NestJS MCP overview](https://docs.nestjs.com/mcp/overview.md).
