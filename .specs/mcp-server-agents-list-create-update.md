---
title: Expor ferramentas MCP para listar, criar e atualizar agentes
status: rascunho
created: 2026-12-02
updated: 2026-12-02
owner: Usuário solicitante
type: feature
---

# Expor ferramentas MCP para listar, criar e atualizar agentes

## 1. Contexto e problema

A plataforma (monorepo `my-turborepo`, backend `apps/api` NestJS 12 ESM, frontend `apps/web`) já possui o domínio de agentes (CRUD REST) e um console para gerenciar servidores MCP do lado cliente (`./.specs/mcp-servers-config.md`). O `ARCHITECTURE.md` (seção 4.5 / Alvo) prevê “Expor a API como servidor MCP para clientes de IA externos (ferramentas de consulta/execução de agentes)”.

Hoje não existe um **servidor MCP exposto pela plataforma** que permita a clientes MCP listar, criar e atualizar agentes via protocolo MCP. Esta spec cobre apenas essas três operações como primeiro passo.

Arquivos/workspaces prováveis de impacto: `apps/api` (novo módulo/integração de servidor MCP, reutilizando casos de uso de `src/agents/*`), documentação em `.docs/DEVELOPMENT.md` e ajuste em `.docs/ARCHITECTURE.md` se o item sair de “Alvo”.

## 2. Objetivo

Disponibilizar um **servidor MCP** da plataforma (transporte **HTTP**, via SSE ou Streamable HTTP — definição final no plano) que exponha três ferramentas para clientes MCP:

1. **Listar agentes** com filtros/paginação compatíveis com a API REST atual.
2. **Criar agente** com o mesmo contrato de criação da API REST atual (incluindo configuração inicial opcional quando aplicável).
3. **Atualizar agente** com os mesmos campos editáveis da API REST atual (`PATCH /agents/:id`).

Resultado verificável: um cliente MCP autenticado consegue conectar, listar, criar e atualizar agentes com comportamento coerente à API REST existente.

## 3. Escopo

### 3.1 Inclui

- Servidor MCP exposto pela plataforma via **HTTP** (SSE e/ou Streamable HTTP; a escolha técnica final fica no plano de implementação), com documentação de conexão em `.docs/DEVELOPMENT.md`.
- **Autenticação obrigatória** em todas as chamadas às tools: cliente deve enviar credencial válida (ex.: header `Authorization: Bearer <token>` ou header configurável), validada no servidor; requisições inválidas/ausentes retornam erro de autenticação (ex.: 401). O mecanismo exato (variável de ambiente, lista de tokens/API keys) é definido no plano, sem segredos no repositório.
- Três tools MCP (nomes sugeridos, finais no plano):
  - `agents_list` — lista agentes.
  - `agents_create` — cria agente.
  - `agents_update` — atualiza agente.
- Mapeamento para os casos de uso/serviços existentes em `apps/api/src/agents/*`, reutilizando validações e regras de negócio (sem duplicação).
- Tradução de erros de domínio (validação, não encontrado, conflito) para respostas de erro do MCP claras, sem expor stack traces nem segredos.
- Ajuste em `.docs/ARCHITECTURE.md` removendo/movendo o item “Expor a API como servidor MCP…” de “Alvo” para “Implementado” quando aplicável (conforme realidade após implementação).

### 3.2 Não inclui

- Tools para excluir agentes, gerenciar configurações/versionamento, chat, memórias, servidores MCP vinculados ou execução/agendamento.
- UI no `apps/web` para administrar o servidor MCP exposto (pode ser spec futura).
- Transporte **stdio** nesta entrega (apenas HTTP). Se necessário, será tratado em spec/ADR futuro.
- OAuth completo para clientes MCP nesta entrega (apenas token/API key conforme acima).
- Novos modelos de dados além dos já existentes em `agents` (qualquer migração fica fora desta spec).

## 4. Personas e fluxos principais

- **Desenvolvedor/integrador**: configura um cliente MCP com URL do servidor, header de autenticação e invoca as tools para operar agentes.
- **Fluxo — listar (`agents_list`)**: cliente autenticado chama a tool com filtros opcionais → servidor valida auth → chama serviço de listagem → retorna lista e metadados de paginação conforme contrato atual da API.
- **Fluxo — criar (`agents_create`)**: cliente envia payload → validação (reutilizando regras existentes) → cria agente (e configuração inicial se enviada, conforme API) → retorna agente criado.
- **Fluxo — atualizar (`agents_update`)**: cliente envia `id` + campos permitidos → validação → atualização via caso de uso existente → retorna agente atualizado.
- **Erros**: 401/403 para auth ausente/inválida; 400 para validação; 404 para não encontrado; 409 para conflitos (ex.: nome duplicado, se aplicável) — traduzidos para erro MCP legível.

## 5. Requisitos funcionais

- **RF-01**: O servidor MCP exposto anuncia exatamente as tools `agents_list`, `agents_create` e `agents_update` (nomes finais podem variar apenas se documentado no plano; preferir estes nomes).
- **RF-02**: `agents_list` aceita parâmetros equivalentes à listagem REST atual: `q` (busca opcional), `status`, `triggerType`, `page`, `pageSize`. Retorna estrutura compatível com a resposta atual de listagem (`data` + `meta`: page, pageSize, total, totalPages).
- **RF-03**: `agents_create` aceita o mesmo payload do `POST /agents` atual: `name`, `description` (opcional), `instructions`, `status` (opcional, default ACTIVE) e `config` opcional inicial (triggerType, cronExpression, timezone, model, temperature, maxTokens, requireApproval, settings conforme contrato vigente). Retorna o agente criado no formato equivalente ao presenter atual.
- **RF-04**: `agents_update` aceita `id` (ou identificador equivalente) e os mesmos campos editáveis do `PATCH /agents/:id`: `name`, `description`, `instructions`, `status` (envio parcial permitido quando aplicável). Retorna o agente atualizado.
- **RF-05**: Erros de validação, não encontrado e conflito do domínio são mapeados para erros MCP com mensagem clara em pt-BR quando o domínio já fornecer; não expor detalhes internos/stack traces.
- **RF-06**: Toda chamada às tools exige autenticação válida; ausência ou falha retorna erro de autenticação (não processa a operação).
- **RF-07**: `.docs/DEVELOPMENT.md` documenta: como habilitar o servidor MCP, URL/endereço do transporte HTTP, nome/header de autenticação, variáveis de ambiente necessárias (sem valores), e exemplo de configuração de cliente MCP.

## 6. Regras de negócio

- **RN-01**: Reutilizar integralmente validações e regras do slice `agents` (nenhuma duplicação de regra de negócio fora dos use-cases/serviços existentes).
- **RN-02**: Autenticação obrigatória para todas as tools; política de token/API key definida por configuração do servidor (env), sem valores versionados.
- **RN-03**: Respostas não expõem campos sensíveis internos além do já exposto pela API REST; manter alinhamento com presenters atuais.
- **RN-04**: `agents_update` respeita exatamente os campos permitidos pelo `PATCH /agents/:id` atual (incluindo regras de status se houver).

## 7. Modelo de dados

Sem alterações de schema obrigatórias. Utiliza-se o modelo existente de `agents` (e entidades relacionadas usadas no fluxo de criação com config inicial, se mantido). Migrações só se surgirem necessidades descobertas no plano (devem ser evitadas e, se necessárias, justificadas).

## 8. Contratos/API

- Interface primária: **protocolo MCP** (tools). Endpoints REST existentes em `/agents` permanecem como estão (não substituídos por esta spec).
- O servidor MCP exposto pode ser publicado em um endpoint HTTP dedicado (ex.: caminho sob `/mcp` ou outro definido no plano); a URL final e o tipo de sessão (SSE vs Streamable HTTP) devem ser documentados.
- **Schemas (implementados/alinhados à API):**
  - `agents_list`: entrada `{ q?, status?, triggerType?, page?, pageSize? }` → saída alinhada à listagem REST (`{ data, meta }`).
  - `agents_create`: entrada = body do `POST /agents` atual (`name`, `description?`, `instructions`, `status?`, `config?`) → saída = agente criado (formato do presenter).
  - `agents_update`: entrada `{ id: string, name?, description?, instructions?, status? }` → saída = agente atualizado (formato do presenter).
- Nomes e descrições das tools em pt-BR ou en a definir no plano (recomendado pt-BR nas descrições para consistência com o produto).

## 9. Arquitetura e organização

- Seguir `apps/api`: camadas `interface` / `application` / `domain` / `infrastructure`, ESM com imports `.js`, validação no padrão do projeto.
- Criar módulo dedicado para o servidor MCP exposto (ex.: `apps/api/src/mcp-server/` ou nome definido no plano), chamando use-cases de `agents` (não duplicar lógica).
- Biblioteca/SDK MCP para Node a escolher no plano (compatível com transporte HTTP escolhido). Registrar decisão relevante em ADR se impactar segurança/arquitetura.
- Autenticação implementada como middleware/guard na camada de interface do servidor MCP, lendo configuração de env.

## 10. Requisitos não funcionais

- **Segurança**: autenticação obrigatória; não logar tokens/segredos; validar todas as entradas; respostas de erro sem stack traces em produção.
- **Observabilidade**: log mínimo de invocações (tool, resultado sucesso/erro, sem payloads sensíveis) se houver padrão no projeto.
- **Performance**: respeitar paginação/limites da listagem atual; evitar respostas excessivamente grandes.
- **Compatibilidade**: Node.js/Bun conforme repo; documentação do transporte HTTP escolhido.

## 11. Critérios de aceite

- **CA-01**: Com autenticação válida, um cliente MCP lista agentes via `agents_list` e recebe estrutura compatível com `GET /agents` (incluindo paginação quando aplicável).
- **CA-02**: Com autenticação válida, `agents_create` cria um agente válido (incluindo caso com `config` inicial, se enviado) e o recurso passa a constar na listagem.
- **CA-03**: Com autenticação válida, `agents_update` altera campos permitidos de um agente existente e a API REST reflete a alteração.
- **CA-04**: Chamadas sem credencial ou com credencial inválida retornam erro de autenticação (não executam a tool).
- **CA-05**: Payloads inválidos retornam erro de validação claro; id inexistente em update retorna erro de não encontrado (mapeado para MCP).
- **CA-06**: `.docs/DEVELOPMENT.md` contém seção descrevendo como configurar e conectar um cliente MCP às tools de agentes (URL, auth, exemplo).
- **CA-07**: `lint`, `check-types` e testes relacionados passam conforme `.docs/QA.md`; build do `api` continua funcional.

## 12. Testes e QA

- Testes unitários da camada de adaptação MCP → use-cases (mocks dos serviços de agents), cobrindo os três fluxos e erros de auth/validação quando aplicável.
- Teste de integração do servidor MCP (se viável) para pelo menos: lista com auth, create, update, rejeição sem auth. Caso não seja viável, documentar validação manual em passos no relatório.
- Portões obrigatórios: `bun run lint`, `bun run check-types`, `bun run format` e testes do(s) workspace(s) tocado(s) conforme `.docs/QA.md`.

## 13. Riscos e dependências

- Escolha entre SSE e Streamable HTTP impacta clientes suportados e complexidade; decisão no plano (com ADR se relevante).
- Expor escrita (create/update) via MCP aumenta superfície de risco; mitigado por autenticação obrigatória e reutilização de validações.
- Diferenças sutis entre schemas REST e MCP podem gerar retrabalho; mitigar definindo schemas explicitamente no plano a partir dos contratos atuais.
- Dependência da estabilidade do slice `agents` (já existente).

## 14. Decisões e Q&As

- **Q1**: Três funcionalidades iniciais? **R:** Sim — listar, criar e atualizar agentes (excluir e demais fora).
- **Q2**: Servidor MCP **exposto pela plataforma** (alvo ARCHITECTURE 4.5)? **R:** Sim.
- **Q3 (2026-12-02)**: Transporte? **R:** Apenas **HTTP** (SSE ou Streamable HTTP; escolha final no plano). Stdio fora desta entrega.
- **Q4 (2026-12-02)**: Autenticação? **R:** **Obrigatória** para todas as tools; credencial via header configurável (ex.: API key/token), rejeição 401/403 quando ausente ou inválida. Mecanismo de armazenamento/config via env, sem segredos no repo.
- **Q5 (2026-12-02)**: `agents_create` replica `POST /agents` (incl. `config` opcional inicial)? **R:** **Sim**.
- **Q6 (2026-12-02)**: `agents_update` permite mesmos campos do `PATCH /agents/:id`? **R:** **Sim** (`name`, `description`, `instructions`, `status`, conforme API atual).
- **Q7 (2026-12-02)**: `agents_list` suporta mesmos filtros/paginação da API (`q`, `status`, `triggerType`, `page`, `pageSize`)? **R:** **Sim**, retorno alinhado à listagem atual (`data` + `meta`).

## 15. Referências

- `.docs/ARCHITECTURE.md` (seções 4 e 4.5 — MCP)
- `./.specs/mcp-servers-config.md` (lado cliente MCP no app)
- `./.specs/agents-crud.md` e implementação em `apps/api/src/agents/*`
- `.docs/DEVELOPMENT.md`, `.docs/RULES.md`, `.docs/QA.md`
