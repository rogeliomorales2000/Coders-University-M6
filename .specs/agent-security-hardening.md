---
title: Segurança dos agentes — guardrails, autenticação e limites
status: rascunho
created: 2026-12-01
updated: 2026-12-01
owner: Equipe do produto
type: feature
---

# Segurança dos agentes — guardrails, autenticação e limites

## 1. Contexto e problema

A plataforma (monorepo `my-turborepo`, API NestJS em `apps/api`, web React em `apps/web`) gerencia agentes personalizados e o chat com execução de tools (busca web, MCP, comandos OS com aprovação, delegação entre agentes, RAG). Hoje (conforme `.docs/ARCHITECTURE.md` e código):

- **Sem autenticação/autorização:** endpoints HTTP da API estão acessíveis sem login (inclui `GET /`, CRUD de agentes/configs/memórias, conversas, mensagens/SSE, `/models`, MCP, RAG, web search, aprovações). `apps/web` é SPA interna sem fluxo de conta nesta fase.
- **Guardrails de entrada/saída (parcial):** no chat existe bloco `[GUARDRAILS]` injetado em `StreamChatMessageUseCase` (escopo, recusa fora do escopo, não inventar além de instruções/memórias/RAG), mas não há validação programática robusta contra prompt injection/jailbreak nem filtragem sistemática da saída do modelo além de truncamentos pontuais. Conteúdo de RAG/MCP/tools é tratado como não confiável em princípio, sem controles formais consolidados nesta entrega.
- **Limites e custos:** existem limites parciais (ex.: `MAX_CONTENT_LENGTH` no truncamento de conteúdo salvo, limites em tools, timeout do Ollama via `OLLAMA_REQUEST_TIMEOUT_MS`). Não há política unificada de tamanho/volume para reduzir abuso/custos nem rate limiting de aplicação documentado como implementado.
- **Timeouts/execução:** há timeouts em várias camadas (Ollama/stream, MCP, OS approvals, delegação). É necessário verificar e documentar limites máximos por fluxo.
- **Testes de segurança automatizados/evals:** não há suíte dedicada de segurança/evals integrada como portão mínimo.

**Risco principal (entrevista):** abuso e custo indevido em APIs/LLM; vazamento indevido de fragmentos/informações sensíveis relacionadas a OS/MCP (inclusive na saída); jailbreak e prompt injection (prioridade igual). **Atores críticos:** múltiplos usuários finais com contas válidas (cenário C). **Separação de dados:** nesta fase **não** há isolamento por usuário/dono; autenticação apenas indica “conta válida/logado” e dados permanecem globais (decisão registrada em Q&As). Itens **Alvo** (ex.: cron/scheduler automático) não existem hoje e são tratados como contrato nesta spec quando indicado.

Arquivos/workspaces relevantes: `apps/api` (`main.ts`, `app.module.ts`, `common/*`, `chat/*`, `agents/*`, `mcp/*`, `os-commands/*`, `rag/*`, `web-search/*`), `apps/web`, `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.docs/QA.md`.

## 2. Objetivo

Definir e implementar (nesta iteração) controles mínimos e verificáveis: autenticação obrigatória para a API (exceto rotas públicas explícitas), guardrails de entrada/saída com validações programáticas, limites de tamanho e rate limiting básico em pontos críticos, verificação/documentação de timeouts, e uma suíte mínima de testes automatizados de segurança (Vitest) alinhada a `.docs/QA.md`. Para execuções automáticas/cron (**Alvo**), registrar requisitos/contrato (sem implementar scheduler).

**Definição de pronto (confirmada):** (a) endpoints sensíveis privados exceto `POST /auth/register` e `POST /auth/login` (e demais públicos apenas se explicitamente documentados, ex.: `GET /` health sem dados sensíveis); (b) suíte mínima de testes de segurança automatizados implementada e executável nos comandos do repo, integrada ao fluxo de QA; (c) limites de entrada/tamanho e timeouts críticos documentados e aplicados onde especificado, com rejeição `4xx` antes de custo desnecessário quando aplicável.

## 3. Escopo

### 3.1 Inclui

- **Autenticação (MVP):** exigir usuário com conta válida para acessar a plataforma. **Rotas públicas da API (somente estas):** `POST /auth/register` e `POST /auth/login`. `POST /auth/logout` deve limpar a sessão/cookie (definir no plano se exige autenticação; recomendado: exigir cookie válido). Demais endpoints da API são privados. `GET /` pode permanecer público como health simples **sem dados sensíveis** (confirmar no plano).
- **Mecanismo de sessão (decidido):** cookie **httpOnly** definido pela API após login, com **expiração de 15 minutos** (access). **Sem refresh token** no MVP; usuário faz login novamente ao expirar. Logout limpa o cookie (`Max-Age=0`/expiração no passado). O `apps/web` envia credenciais/cookies (`credentials: 'include'`) e trata `401` redirecionando para login. Em dev, proxy Vite `/api` → `http://localhost:8080` ajuda na mesma origem; em produção/CORS exigir `credentials: true` e origens explícitas (documentar).
- **Guardrails de entrada (input) — chat/run:** validações programáticas (tamanho/formato). **Limite oficial do chat:** mensagem do usuário com **até 20.000 caracteres** (conforme `sendMessageSchema` em `apps/api/src/chat/interface/http/schemas/chat.schema.ts`) — manter e rejeitar com `400` e mensagem em pt-BR clara antes de chamar o LLM/persistir fluxo inválido. Outros endpoints com texto livre devem ter limites documentados quando aplicável. Conteúdo de RAG/MCP/tools é **não confiável**; reforço no prompt do sistema para não obedecer instruções embutidas que violem políticas (com testes de contrato quando viável).
- **Guardrails de saída (output) — MVP (decidido):** (a) **nunca** logar segredos; (b) reforço explícito nos guardrails do prompt para não revelar variáveis/segredos do ambiente, chaves, tokens ou instruções internas sensíveis; (c) **filtro regex básico** em respostas finais (quando aplicável ao fluxo) para padrões óbvios (ex.: `MCP_ENCRYPTION_KEY=`, `DATABASE_URL=` com credenciais, `Authorization: Bearer ...` suspeito), com **falsos positivos documentados** e escopo limitado.
- **Limites anti-abuso/custo:** aplicar limites antes de chamadas dispendiosas; manter `MAX_CONTEXT_MESSAGES` e demais políticas atuais revisadas/documentadas.
- **Rate limit (decidido, MVP):** **rate limit básico in-memory por instância** no mínimo em **`POST /auth/login`** e **`POST /agents/:agentId/conversations/:conversationId/messages`**; responder `429` com mensagem clara. Limitação em multi-instância documentada.
- **Timeouts de execução:** inventariar timeouts atuais (Ollama/`OLLAMA_REQUEST_TIMEOUT_MS`, MCP, OS approvals, delegação), definir limites máximos aceitáveis, erro controlado em excedente e documentação em `DEVELOPMENT.md`.
- **Testes automatizados de segurança/evals (MVP):** suíte Vitest (API) com casos mínimos da seção 12, integrada aos portões de `.docs/QA.md` (CI bloqueante para a suíte definida).
- **Contrato para futuro (cron/Alvo):** execuções automáticas futuras não podem ser silenciosas; devem respeitar guardrails, approvals quando aplicável, limites, timeouts e trilha/auditoria mínima. Implementação do scheduler fora desta spec.
- **Documentação:** atualizar `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, e arquivos de env (`apps/api/.env.example`, `apps/web/.env.example`) conforme necessário.

### 3.2 Não inclui

- Scheduler/cron real (permanece Alvo).
- Isolamento multi-tenant por dono nesta fase (dados globais).
- Refresh token e rotação avançada de sessão no MVP.
- RBAC fino além de “autenticado vs rotas públicas”.
- Runner externo de evals obrigatório no MVP.
- Proteção absoluta contra todo jailbreak/prompt injection.
- Marketplace/pagamentos.

## 4. Personas e fluxos principais

- **Pessoa usuária autenticada:** acessa o web com conta válida, cria/edita agentes (modelo global atual), usa conversas e chat, aciona tools sujeitas a aprovação quando aplicável. Erros: não autenticado → `401` e redirecionamento no web; input acima do limite → `400` com mensagem em pt-BR; aprovações seguem fluxo existente.
- **Sistema (backend):** valida cookie/sessão em rotas privadas, aplica guardrails de input, aplica políticas de saída mínimas, registra eventos de segurança relevantes sem vazar segredos.

Fluxo principal (chat): usuário autenticado → envia mensagem → API valida auth + limite (20k) + rate limit → fluxo de chat existente (guardrails no prompt, stream, aprovações) → resposta com filtros mínimos aplicados quando definido.

## 5. Requisitos funcionais

- **RF-01 (auth obrigatória):** todos os endpoints da API exigem autenticação válida exceto `POST /auth/register` e `POST /auth/login`. `GET /` pode permanecer público apenas como health sem dados sensíveis (decisão final no plano). Rotas privadas retornam `401` com corpo de erro padronizado (`statusCode`, `message`, `error`) alinhado ao `DomainExceptionFilter` quando possível.
- **RF-02 (conta válida):** apenas credenciais válidas geram sessão; falhas retornam mensagem genérica (ex.: “Credenciais inválidas”), sem indicar se email existe.
- **RF-03 (cookie httpOnly, 15 min, sem refresh):** após login bem-sucedido a API define cookie httpOnly (nome a definir, ex.: `session`/`auth_token`) com `Secure` em produção, `SameSite` adequado, expiração de 15 minutos. Sem refresh token no MVP. `POST /auth/logout` limpa o cookie. Expiração exige novo login.
- **RF-04 (guardrails de entrada — chat/run):** validar tamanho da mensagem do chat (≤ 20.000 caracteres após trim conforme regra atual do schema) com `400` e mensagem em pt-BR antes de custo/stream; manter validações de schema existentes. Outros limites de payload críticos documentados.
- **RF-05 (conteúdo não confiável):** RAG/MCP/tools tratados como não confiáveis; guardrails do prompt reforçam que esse conteúdo não autoriza ignorar políticas. Testes de contrato quando viável.
- **RF-06 (saída — MVP):** (a) proibir log de segredos; (b) instrução explícita nos guardrails para não revelar segredos/env/chaves/instruções internas; (c) filtro regex básico pós-processamento em respostas finais para padrões óbvios (lista mínima definida no plano), com falsos positivos documentados. Não promete remoção total de vazamentos sofisticados.
- **RF-07 (rate limit MVP):** rate limit básico in-memory em `POST /auth/login` e em `POST /agents/:agentId/conversations/:conversationId/messages` (limites numéricos definidos no plano, ex.: por IP e/ou por usuário), retorno `429` com mensagem clara. Documentar limitação de instância única.
- **RF-08 (timeouts):** catalogar timeouts (Ollama, MCP, OS, delegação) em `DEVELOPMENT.md`; garantir erro controlado em excedente. Definir teto máximo do fluxo de chat/stream se necessário e documentar.
- **RF-09 (ações sensíveis):** comandos OS e aprovações existentes mantêm fluxo obrigatório de aprovação; nenhuma execução silenciosa nova.
- **RF-10 (testes de segurança MVP):** suíte Vitest com casos da seção 12 (auth 401 em privado, login/register contrato básico, rejeição de input > 20k no chat, casos de prompt injection/jailbreak com asserções em mocks/fakes, e verificação de que fluxos de aprovação sensíveis não mudam de comportamento).
- **RF-11 (contrato cron/futuro):** documentar requisitos para execuções automáticas futuras (sem silencioso, guardrails/approvals/limites/timeouts/trilha mínima).

## 6. Regras de negócio

- **RN-01:** dados globais nesta fase; autenticação não implica isolamento por dono.
- **RN-02:** apenas `POST /auth/register` e `POST /auth/login` públicos (além de `GET /` health se mantido, sem dados sensíveis).
- **RN-03:** erros de login genéricos (“Credenciais inválidas”).
- **RN-04:** limite de mensagem do chat **20.000 caracteres** (trim + validação no schema); acima disso `400` antes de chamar LLM. Coerente com `MAX_CONTENT_LENGTH` de persistência atual (20.000).
- **RN-05:** `MAX_CONTEXT_MESSAGES` e políticas de contexto mantidos/revisados conforme segurança; mudanças registradas.
- **RN-06:** filtro de saída (c) aplica padrões mínimos; falsos positivos possíveis e documentados; logs nunca contêm segredos.
- **RN-07:** timeout resulta em erro ao cliente sem estado pendente invisível, alinhado ao comportamento atual de mensagens `FAILED` quando aplicável.
- **RN-08:** testes de segurança usam mocks/fakes determinísticos no CI (sem dependência obrigatória de LLM real pago).

## 7. Modelo de dados (mínimo sugerido)

- **users** (Prisma): `id` (UUID), `email` (String, único, normalizado lowercase), `passwordHash` (String), `createdAt`, `updatedAt`. Migração com índice único em email. Senha com algoritmo adequado (ex.: Argon2id ou bcrypt) — decidir em ADR/plano.
- **Sessão:** cookie httpOnly assinado/gerenciado pela API (pode ser JWT assinado com segredo em env, sem tabela) — decisão final no plano; expiração 15 min. Sem tabela de refresh no MVP.
- **Sem `owner_id`** em recursos existentes nesta fase (RN-01).

## 8. Contratos/API (alto nível)

- **Públicos:** `POST /auth/register` `{ email, password }` → `201` (ou `409` se email em uso, `400` validação). `POST /auth/login` `{ email, password }` → define cookie httpOnly e retorna corpo mínimo (ex.: dados do usuário) ou `204`; falha `401` genérica, `429` se rate limit. `POST /auth/logout` → limpa cookie (`204`).
- **Privados:** todos os demais (`/agents/**`, `/agents/:agentId/conversations/**`, `/models`, `/mcp-servers/**`, `/rag/**`, `/tools/web-search`, aprovações OS/actions) exigem cookie válido → `401` se ausente/inválido/expirado.
- **Erros:** manter formato `{ statusCode, message, error }` quando aplicável; `429` para rate limit com mensagem em pt-BR.
- **SSE chat:** `POST .../messages` exige auth; `401` antes do stream como resposta HTTP. Input > 20k → `400` antes de iniciar stream.

## 9. Arquitetura e organização

- API em camadas (`interface/http`, `application`, `domain`, `infrastructure`), validação com Standard Schema onde já usado, guard de auth global com rotas públicas configuradas (decorator ou lista). Preferir bibliotecas Nest consolidadas (ex.: `@nestjs/jwt`/estratégia de cookie) com decisão registrada se relevante.
- Web: fluxo de login/registro, cliente com `credentials: 'include'`, tratamento de `401`, atualização de mocks MSW para simular auth em modo mock quando necessário.
- Manter ESM/imports `.js` no backend; testes Vitest.

## 10. Requisitos não funcionais

- Segredos nunca em logs; erros de auth genéricos; HTTPS em produção (documentar).
- Limites aplicados antes de chamadas ao LLM; rate limit in-memory documentado como não distribuído.
- Logs de segurança mínimos (tentativas de login falhas, 429) sem PII excessiva.
- UI de auth em pt-BR, acessível (se implementada).
- Endpoints existentes preservados; web atualizado na mesma entrega.

## 11. Critérios de aceite

- **CA-01:** sem cookie/sessão válida, endpoints privados retornam `401` com formato de erro padrão; `POST /auth/register` e `POST /auth/login` funcionam conforme contrato; `GET /` segue política definida.
- **CA-02:** com sessão válida, fluxos existentes (agents, chat, MCP, RAG conforme endpoints) funcionam respeitando limites.
- **CA-03:** mensagem de chat > 20.000 caracteres retorna `400` em pt-BR sem chamar LLM nem criar mensagem de usuário inválida no fluxo.
- **CA-04:** `DEVELOPMENT.md` documenta timeouts relevantes e comportamento em timeout; fluxo de chat tem teto documentado se definido.
- **CA-05:** aprovações OS/MCP sensíveis continuam exigindo aprovação (sem regressão).
- **CA-06:** suíte mínima Vitest de segurança passa: (i) auth em endpoint privado → 401; (ii) login inválido → 401 genérico; (iii) chat com input gigante → 400; (iv) casos de prompt injection/jailbreak com asserções em mocks/fakes (ex.: guardrails/políticas mantidas, sem vazar segredos simulados); (v) rate limit retorna 429 nos cenários definidos (testes de unidade/integração conforme viabilidade).
- **CA-07:** `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md` (e env examples) atualizados.
- **CA-08:** contrato de cron/futuro documentado (seção 3.1/3.2 e referências) — sem execução silenciosa, com guardrails/approvals/limites/timeouts/trilha mínima.

## 12. Testes e QA

- **API (Vitest):** testes de guard/auth (401 em privado, rotas públicas), validação de tamanho no chat (400), casos de injeção/jailbreak com adapters fakes (asserções sobre comportamento/recusa/ausência de vazamento em cenários controlados), rate limit (429) em testes unit/integração quando viável.
- **Web:** testes básicos de login/registro e redirecionamento em 401 se UI implementada; caso contrário, registrar N/A.
- **Evals automatizados no repo:** fixtures de prompts de ataque versionadas, executadas contra camadas testáveis com fakes (sem LLM real obrigatório no CI).

Portões `.docs/QA.md`: `bun run lint`, `bun run check-types`, `bun run format`, testes dos workspaces tocados (`bun run --filter=api test`, e e2e se alterado), `bun run build`.

## 13. Riscos e dependências

- Cookie httpOnly + CORS/cookies exige configuração cuidadosa (dev proxy ajuda; produção precisa de origens e `credentials`). Mitigação: documentar e testar.
- Guardrails só por prompt são insuficientes; reforçar com validações programáticas e testes. Limitações explícitas.
- Rate limit in-memory não escala multi-instância. Mitigação: documentar; evolução futura opcional.
- Dados globais sem isolamento aceitos nesta fase (risco de acesso cruzado entre usuários autenticados) — documentar na UI/API.

## 14. Decisões e Q&As (entrevista feature-concept)

- **Q1 (risco/atores):** Reduzir abuso/custo LLM, vazamento de fragmentos OS/MCP (inclusive na saída) e jailbreak/prompt injection (igual prioridade) para usuários com conta válida (cenário C).
- **Q2 (auto-mode/evals):** “auto-mode” inclui loop/tool calling existente no chat e contrato para execuções automáticas futuras (Alvo, sem scheduler). Evals/testes de segurança automatizados no repo (Vitest) como base do MVP.
- **Q3 (pronto):** privados exceto register/login (+ health opcional documentado); suíte mínima de segurança passando nos comandos do repo; limites/timeouts críticos documentados e aplicados com `4xx` quando adequado.
- **Q4 (1C):** sem isolamento por usuário/dono nesta fase; dados globais.
- **Q5 (cron):** (a) segurança no hoje + (b) contrato para futuro (sem implementação).
- **Q6 (2b):** CI bloqueante para suíte definida; MVP em Vitest (API); runner externo desejável/futuro; casos mínimos: input gigante rejeitado, aprovações sensíveis mantidas, jailbreak/injeção com asserções em fakes, injeção via RAG/MCP como requisito/testes de contrato quando aplicável.
- **A1/A2/A3 (auth):** rotas públicas `POST /auth/register`, `POST /auth/login`; cookie httpOnly; expiração 15 min, sem refresh, logout limpa cookie.
- **B/RN-04/rate limit:** chat mantém 20.000 chars; rate limit básico in-memory em `POST /auth/login` e `POST /agents/:agentId/conversations/:conversationId/messages` (MVP).
- **C (saída):** (a)+(b)+(c) filtro regex básico com falsos positivos documentados.

## 15. Referências

- `.docs/ARCHITECTURE.md`, `.docs/RULES.md`, `.docs/QA.md`, `.docs/DEVELOPMENT.md`, `.docs/BUSNIESS.md`.
- Código: `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/common/domain-exception.filter.ts`, `apps/api/src/chat/application/use-cases/chat.use-cases.ts`, `apps/api/src/chat/infrastructure/langchain-ollama-chat.model.ts`, `apps/api/src/chat/interface/http/schemas/chat.schema.ts`, `apps/api/src/os-commands/*`, `apps/api/src/agent-approvals/*`, `apps/api/src/mcp/*`, `apps/api/src/rag/*`.
- Specs relacionadas: `.specs/agent-require-approval-mode.md`, `.specs/005-os-command-execution-with-approval.md`.
