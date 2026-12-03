# Plano de implementação — Segurança dos agentes (agent-security-hardening)

## Problema

A API e o web operam sem autenticação, com guardrails de prompt parcialmente implementados, limites de input não unificados para todos os fluxos críticos e ausência de suíte dedicada de testes de segurança/evals. O objetivo é reduzir abuso/custo e riscos de vazamento/jailbreak/prompt injection com controles mínimos e verificáveis, introduzindo autenticação por cookie httpOnly, guardrails programáticos, rate limit básico e testes automatizados (MVP), além de documentar contrato para execuções automáticas futuras (sem scheduler).

## Abordagem

- **Autenticação (MVP):** módulo `auth` no `apps/api` com registro/login/logout, persistência em `users` (Prisma), hash de senha (ex.: `bcrypt` ou `bcryptjs`), emissão de JWT assinado com segredo em env e envio via cookie `httpOnly` (15 min, `SameSite` configurável, `Secure` em produção). Guard global Nest com decorator/metadata para rotas públicas (`POST /auth/register`, `POST /auth/login`; `GET /` mantém público como health sem dados sensíveis, confirmado em implementação). `POST /auth/logout` recomendado como privado (exige cookie) para limpar cookie; alternativa documentada se público. CORS configurado com `credentials: true` e origens explícitas.
- **Web (`apps/web`):** páginas/fluxos de login e registro (pt-BR), cliente HTTP com `credentials: 'include'`, tratamento de `401` (redirecionar para login), atualização de MSW/mocks quando necessário para modo mock.
- **Guardrails entrada:** manter validação de 20.000 caracteres no chat (`sendMessageSchema`); reforçar validações em outros pontos críticos se identificado; limites de payload documentados.
- **Guardrails saída (MVP):** (a) revisão de logs para não vazar segredos; (b) reforço do bloco `[GUARDRAILS]` no `StreamChatMessageUseCase` para proibir revelar segredos/env/chaves/instruções internas; (c) filtro regex básico aplicado ao texto final da resposta do assistente antes de persistir/exibir no fluxo do chat (escopo inicial), com falsos positivos documentados.
- **Rate limit MVP (in-memory):** `ThrottlerModule`/guard simples ou implementação leve em memória para `POST /auth/login` e `POST /agents/:agentId/conversations/:conversationId/messages` (limites definidos no código, ex.: login 5–10/min por IP, mensagens N/min por usuário/IP — valores concretos no plano de código), resposta `429`.
- **Timeouts:** inventário em `DEVELOPMENT.md` (Ollama já existe; MCP/OS/delegação já têm timeouts em código — consolidar tabela) e ajuste de teto do stream de chat apenas se necessário (documentar).
- **Testes:** Vitest (API) para auth, limites, rate limit básico, guardrails de filtro de saída (unit), e casos de prompt injection/jailbreak com mocks/fakes conforme `chat.use-cases.spec.ts`/padrões existentes.
- **Docs/ADR:** atualizar `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `apps/api/.env.example`, `apps/web/.env.example`; criar ADR para decisão de auth (cookie httpOnly + JWT + 15min) se o time considerar arquiteturalmente relevante.

## Passos de implementação

1. **Dependências e ambiente (API/web)**
   - API: adicionar `@nestjs/jwt`, `cookie-parser`, `bcryptjs` (e `@types/*` necessários). Configurar `cookie-parser` em `main.ts`. Configurar CORS com `origin` explícito (env) e `credentials: true`.
   - Variáveis de ambiente: `JWT_SECRET` (obrigatório em produção), `AUTH_COOKIE_NAME` (opcional), `AUTH_COOKIE_MAX_AGE_MS` (default 900000), `CORS_ORIGINS` (lista). Atualizar `.env.example`.

2. **Modelo de dados e migração (Prisma)**
   - Criar `model User` em `prisma/schema.prisma` (id UUID, email único lowercase, passwordHash, createdAt/updatedAt). Gerar migração. `UserRepository` em camada adequada.
   - Não adicionar `owner_id` em agentes/conversas nesta fase.

3. **Módulo Auth (API)**
   - `auth` (domain/application/infrastructure/interface): use cases `register`, `login`, `logout`. Validação com Zod/Standard Schema (email válido, senha mínima 8). Hash bcrypt. JWT 15 min em cookie httpOnly (`Secure` em produção, `SameSite=lax`, `path=/`).
   - Endpoints públicos: `POST /auth/register`, `POST /auth/login`. `POST /auth/logout` recomendado exigir auth para limpar cookie. Guard global com `@Public()` para públicos; demais exigem JWT do cookie → `401`.
   - `GET /` permanece público (health) sem dados sensíveis.

4. **Proteger endpoints existentes**
   - Todos os controllers exceto públicos exigem auth via guard global (verificar Agents, Conversations/Messages, Models, MCP, RAG, WebSearch, OS Commands, Approvals).

5. **Rate limit MVP (in-memory)**
   - Limiter simples em memória para `POST /auth/login` e `POST .../messages` com `429` em pt-BR; documentar limitação multi-instância.

6. **Guardrails de saída (filtro regex básico)**
   - Utilitário `redactLikelySecrets` aplicado ao texto final do assistente antes de persistir/exibir no chat; reforço do `[GUARDRAILS]` no prompt; falsos positivos documentados.

7. **Web — login/registro + cliente + efeito visual (esta iteração)**
   - **Rotas**: `/login` e `/register` (sem `AppShell`, layout próprio de autenticação em tela cheia).
   - **UI (pt-BR)**: formulários com validação (Zod + react-hook-form), estados de loading/erro, links entre login ↔ registro. Estilo alinhado ao tema dark existente (`globals.css` / tokens).
   - **Chamadas API**: `POST /auth/login`, `POST /auth/register` com `credentials: 'include'`; tratamento de `401` no cliente já adiciona redirect (ajustar fluxo para não redirecionar em loop na própria tela de auth).
   - **Efeito “redes neurais” (fundo)**: camada decorativa com nós circulares e linhas/conexões animadas, visual **dark**. Implementação preferencial em **Canvas + JS leve** (ou alternativa CSS animada) com **`prefers-reduced-motion`** respeitado (desativar/reduzir animação). Não pode prejudicar legibilidade/acessibilidade do formulário (contraste, foco visível). Usar skills `frontend-design` e `web-design-guidelines` como referência.
   - **MSW**: ajustar mocks para login/register/logout e estado de sessão em modo mock, se necessário (evitar quebrar dev mock).
   - **Navegação**: após login/registro bem-sucedidos, redirecionar para `/agents` (ou rota padrão). Rotas protegidas continuam exigindo auth no backend; no front, 401 leva a `/login`.

8. **Testes (API)**
   - Unit: validadores auth, filtro de saída, rate limit (se isolado).
   - E2E/integration: 401 em privado, login inválido genérico, chat >20k → 400, casos de prompt injection com mocks/fakes (conforme padrão), rate limit 429 quando viável. Manter `fileParallelism: false` em e2e se aplicável.

9. **Documentação e ADR**
   - Atualizar `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.env.example` (api/web). Criar ADR para cookie httpOnly + JWT 15min + sem refresh se aplicável.

10. **QA e entrega**
    - Rodar `bun run lint`, `bun run check-types`, `bun run format`, testes afetados, `bun run build`. Registrar passos manuais de QA (login, registro, 401, efeito visual reduzido com `prefers-reduced-motion`, fluxo protegido).

## Critérios de aceite (do plano)

- CA-01..CA-08 da spec `agent-security-hardening.md` atendidos na medida do MVP definido.
- Rotas públicas funcionam; demais exigem auth (401). Cookie httpOnly com 15 min; logout limpa.
- Chat rejeita >20k com 400; rate limit em login e mensagens retorna 429 quando excedido (testado).
- Filtro de saída básico ativo e documentado; guardrails de prompt reforçados.
- Testes de segurança mínimos passando; docs e ADR criados/atualizados.

## Q&As (da feature-concept / refinamento)

- A1: públicas `POST /auth/register`, `POST /auth/login` (e `GET /` health opcional documentado).
- A2: cookie httpOnly.
- A3: expiração 15 min, sem refresh, logout limpa cookie.
- B: chat 20.000 chars; rate limit in-memory em login e mensagens (`/messages`).
- C: saída com (a)+(b)+(c) filtro regex básico + falsos positivos documentados.
- Sem isolamento por usuário/dono nesta fase (dados globais).
- Cron/futuro: apenas contrato documentado (sem scheduler).
