---
title: Memória e guardrails para especialização de agentes
status: aprovada
created: 2026-11-27
updated: 2026-11-27
owner: usuário
type: feature
---

# Memória e guardrails para especialização de agentes

## 1. Contexto e problema

Hoje os agentes são definidos por **instruções** e **configuração** (modelo, temperatura etc.), com chat em conversas persistidas (PostgreSQL) e tools/MCPs integrados no loop. Não existe um modelo explícito de:

- **Guardrails** formais: regras que restrinjam o agente a responder “apenas dentro do escopo definido nas instruções de criação” (além do texto livre do prompt).
- **Memória persistida (hard/long prazo)** estruturada além do histórico bruto de mensagens: resumos/ fatos reaproveitáveis entre sessões.
- **Memória temporária (soft/curto prazo)** tratada como conceito separado da “memória de execução atual” (contexto da conversa em andamento), com política clara de injeção no prompt.

O objetivo é permitir que agentes sejam mais **especialistas** em tarefas por meio de **guardrails simples**, **memória combinada com tools/MCPs** e dois tipos de memória: **hard** (banco, resumos de conversas/histórico consolidado) e **soft** (execução/conversa atual).

Itens “Alvo”/não implementados hoje (ver `ARCHITECTURE.md`): conceito formal de **runs**/execuções agendadas com histórico dedicado (há apenas conversas/mensagens e chat manual). Esta spec trata **runs** como referência futura quando aplicável à memória hard.

## 2. Objetivo

Definir e implementar (MVP) um modelo mínimo de:

- **Guardrails**: regras textuais obrigatórias no prompt do agente, reforçando que ele deve responder ao usuário **apenas com base nas instruções definidas na criação** (e escopo declarado), com comportamento previsível em desvios (recusa educada / redirecionamento), sem depender de sistema externo de políticas na primeira versão.
- **Memória hard (persistida)**: armazenamento de **resumos de conversas** (ou extratos consolidados) no banco, associados ao agente (e opcionalmente à conversa), reutilizáveis em futuras interações como contexto adicional injetado no prompt (com limites de tamanho).
- **Memória soft (temporária)**: uso explícito do **histórico da conversa atual** (janela/contexto já existente no chat) como memória de curto prazo da execução, documentando limites (ex.: `MAX_CONTEXT_MESSAGES` já existente) e inclusão no prompt.

Resultado mensurável (MVP): agente em chat passa a receber no prompt uma seção de **guardrails** derivada das instruções/config do agente e, quando houver **resumo hard** disponível, uma seção de **memória (resumo)**; resumos podem ser gerados/salvos por fluxo definido (manual ou automático pós-conversa) e aparecem em testes manuais/integrados conforme critérios de aceite.

## 3. Escopo

### 3.1 Inclui (MVP)

- Definição de contrato de **guardrails** como bloco de texto injetado no system prompt (ex.: trecho fixo + reforço das `instructions` do agente), sem engine de regras complexa.
- Modelo de dados e persistência para **resumos de memória hard** vinculados a agente (e, se útil, a conversa) no PostgreSQL (Prisma), incluindo data, conteúdo resumido e origem.
- Política de injeção no prompt: ordem e limites (tamanho máximo de caracteres/tokens aproximado por truncamento simples, documentado).
- **Memória soft**: documentação e uso consistente do histórico da conversa atual como curto prazo (sem novo armazenamento durável além do já existente em `messages`/conversas).
- Endpoints ou mecanismos mínimos para criar/listar resumos (conforme viabilidade técnica) e/ou geração automática ao encerrar contexto definido (a decidir na implementação, registrado em Q&As).
- Especialização do agente combinada com **memórias + tools + MCPs** (as memórias informam contexto; tools/MCPs continuam disponíveis conforme já implementado).

### 3.2 Não inclui

- Engine completa de políticas/compliance com DSL, avaliação em tempo real por serviço externo, ou bloqueio determinístico de tools por guardrail além de orientação no prompt (salvo evolução futura).
- Sistema completo de **runs** agendados com histórico de execução dedicado (apenas compatibilidade de design se mencionado).
- Busca semântica/RAG avançado sobre memórias (vetores) no MVP; foco em resumos textuais e/ou últimas entradas relevantes de forma simples.
- UI completa de gestão de memórias no web (pode ser API-first no MVP), exceto se estritamente necessário para validação manual.
- Garantir que todo modelo siga guardrails em 100% dos casos (limitação conhecida de LLMs); o MVP estabelece **reforço por prompt e testes manuais**.

## 4. Personas e fluxos principais

- **Criador/operador de agente**: define `instructions` (e opcionalmente futuras configurações de guardrails/memória) para especializar o agente; espera que o agente responda dentro do escopo.
- **Usuário final (chat)**: conversa com o agente; o sistema injeta guardrails e memórias relevantes; o agente recusa educadamente pedidos fora do escopo, quando aplicável.

Fluxos principais (alto nível):

1. **Criação/edição de agente**: instruções definem escopo e guardrails textuais (MVP). (Sem mudança obrigatória de API além do uso das `instructions`.)
2. **Chat (mensagem do usuário)**: montar prompt = system (guardrails + instructions + resumo hard opcional) + memória soft (janela de mensagens da conversa) + nova mensagem; chamar modelo; persistir mensagens como hoje.
3. **Pós-conversa / geração de memória hard (MVP, a definir)**: ao atingir critério (ex.: fim de conversa, ação manual, ou job futuro), gerar resumo textual e persistir em tabela de memórias do agente/conversa.

Estados de erro: falha ao gerar resumo não deve impedir o chat; ausência de memória hard é comportamento normal (prompt sem seção de memória).

## 5. Requisitos funcionais

- **RF-01**: O sistema DEVE injetar no prompt do agente um bloco de **guardrails** explícito, derivado das `instructions` e de um texto padrão que oriente: “responder apenas ao usuário com base nas instruções e no escopo definidos para este agente; em pedido fora do escopo, recusar de forma educada e sugerir o que está no escopo”.
- **RF-02**: O sistema DEVE tratar o **histórico da conversa atual** como **memória soft** e incluí-lo no contexto enviado ao modelo, respeitando limites já existentes (ex.: `MAX_CONTEXT_MESSAGES`, atualmente 40) ou novos limites documentados.
- **RF-03**: O sistema DEVE persistir **resumos de memória hard** (texto + metadados mínimos: agente, data, origem, referência opcional à conversa) em banco de dados.
- **RF-04**: Quando existirem resumos hard elegíveis, o sistema DEVE injetar no prompt até **3 resumos mais recentes** (configurável depois), com **limite de ~2000 caracteres** no total da seção de memória hard (truncar do mais antigo para o mais novo, se necessário), rotulado claramente (ex.: “Memória (resumos anteriores)”).
- **RF-05**: No MVP, a criação de resumos hard pode ser **manual via API interna** (`POST /agents/:id/memories`) para validação; geração automática pós-conversa fica como evolução (registrar decisão).
- **RF-06**: O comportamento de guardrails e memórias DEVE ser compatível com o fluxo de chat atual (SSE), sem quebrar contratos existentes de mensagens/conversas.
- **RF-07**: Especialização do agente DEVE poder se apoiar em **memórias + tools + MCPs** (documentado); tools/MCPs continuam sujeitos a regras já existentes (ex.: aprovação de comandos SO, permissões MCP) quando aplicável.

## 6. Regras de negócio

- **RN-01**: Guardrails no MVP são **orientação por prompt**; não substituem validações de segurança do sistema (ex.: execução SO ainda exige aprovação quando aplicável).
- **RN-02**: Memória hard é associada ao **agente** (e opcionalmente à conversa de origem); resumos não devem conter segredos desnecessários (evitar copiar tokens/credenciais; orientar geração).
- **RN-03**: Limites de injeção de memória hard: definir teto de caracteres (ex.: 2000–4000) e truncar com indicação implícita/explicita se exceder (documentado). Limites de memória soft seguem política já existente ou nova, documentada.
- **RN-04**: Se a geração de resumo falhar, o chat **não** deve falhar; apenas segue sem nova memória hard.
- **RN-05**: Exclusão de agente/conversa deve definir o que acontece com memórias hard associadas (cascade ou retenção) — decidir e registrar em Q&As/migração.

## 7. Modelo de dados (proposta MVP)

Base: `apps/api/prisma/schema.prisma` (tabelas `agents`, `conversations`, `messages`).

**Opção A (recomendada para MVP, flexível):** nova tabela `agent_memories`

- `id` UUID PK (default `gen_random_uuid()`), `agent_id` UUID FK → `agents.id` (ON DELETE CASCADE), `conversation_id` UUID FK → `conversations.id` nullable (ON DELETE SET NULL), `kind` VARCHAR/enum simples (MVP: `SUMMARY`), `content` TEXT (resumo), `source` VARCHAR (ex.: `MANUAL`, `POST_CONVERSATION`), `created_at` TIMESTAMPTZ.
- Índices: `(agent_id, created_at DESC)`. Limite de tamanho do `content` a validar em aplicação (ex.: máx. 4000 chars) antes de persistir.
- Migração Prisma em `prisma/migrations`.

**Opção B (mais simples):** coluna `summary TEXT nullable` em `conversations` (e/ou `summary` no agente) — aceita apenas 1 resumo por conversa/agente; menos auditável. Preferir A se houver tempo; B é fallback aceitável se prazo curto (decidir em implementação e registrar em ADR/commit).

Regra RN-05: ao excluir agente, remover memórias (cascade). Ao excluir conversa, manter memórias com `conversation_id` nulo (SET NULL) ou remover — definir na migração (recomendado SET NULL para preservar aprendizado do agente).

## 8. Contratos/API (MVP)

API interna (sem UI obrigatória no MVP):

- `POST /agents/:id/memories` (body: `{ content, conversationId?, source? }`) — cria resumo manual (para teste). Resposta 201 com o registro.
- `GET /agents/:id/memories?limit=10` — lista resumos mais recentes (máx. 50). Resposta `{ data: [...] }`.
- `POST /agents/:agentId/conversations/:conversationId/summary` (opcional) — gera resumo a partir das mensagens da conversa (pode chamar modelo ou aceitar texto) e persiste; decisão de implementação na Fase 2.

Chat `POST /agents/:agentId/conversations/:conversationId/messages` (SSE): passa a montar prompt com guardrails + memória hard (top N) + memória soft (janela atual). **Contrato de eventos SSE inalterado** (`start`, `delta`, `done`, `error`).

## 9. Arquitetura e organização

- Backend NestJS em camadas (`interface` / `application` / `domain` / `infrastructure`), ESM, imports `.js`.
- Lógica de montagem do prompt (guardrails + soft + hard) preferencialmente em camada de aplicação/serviço de chat, mantendo `ChatModelPort` estável.
- Persistência de memórias hard via Prisma (novo repositório/serviço ou extensão do domínio de chat/agents conforme decisão arquitetural).
- Sem novos workspaces no MVP, salvo necessidade justificada.

## 10. Requisitos não funcionais

- **Segurança**: não persistir segredos em resumos; truncar entradas longas para evitar abuso de tokens/custo.
- **Performance**: injeção de memória hard limitada (top N resumos, tamanho máximo) para não degradar latência do primeiro token de forma excessiva.
- **Observabilidade**: logar quando memória hard foi injetada (contagem/tamanho), sem logar conteúdo sensível.
- **Compatibilidade**: não alterar comportamento de agentes sem memória hard configurada (retrocompatível).

## 11. Critérios de aceite

- **CA-01**: Em uma chamada de chat, a montagem do prompt inclui um bloco de guardrails (ex.: texto fixo + referência às `instructions`) antes do histórico; verificável por teste unitário do serviço de montagem de prompt.
- **CA-02**: A memória soft continua sendo o histórico da conversa atual limitado por `MAX_CONTEXT_MESSAGES` (ou limite documentado), sem regressão no fluxo SSE.
- **CA-03**: Existe endpoint interno para criar resumo hard (`POST /agents/:id/memories`) e ao menos um resumo pode ser listado (`GET /agents/:id/memories`); em nova mensagem de chat desse agente, o resumo é incluído no prompt (quando presente e dentro do limite).
- **CA-04**: Sem resumos hard, o prompt não inclui seção de memória (ou inclui marcador vazio tratado) e o chat responde normalmente.
- **CA-05**: Erro ao buscar/injetar memória hard é capturado (log) e não impede a geração da resposta do chat.
- **CA-06**: `ARCHITECTURE.md` (ou doc da API) atualizado com menção a guardrails e tabelas/campos de memória hard no MVP.

## 12. Testes e QA

- Testes unitários: montagem do prompt (guardrails presentes, inclusão/omissão de memória hard conforme caso, truncamento).
- Testes de integração/e2e (se aplicável): persistência de resumo e injeção em nova mensagem de chat (pode usar adapter/fake de modelo).
- Portões: seguir `.docs/QA.md` (`lint`, `check-types`, testes do workspace afetado, build).

## 13. Riscos e dependências

- **Modelos locais** podem ignorar parcialmente guardrails; mitigação: linguagem clara nas instructions + testes manuais.
- **Custo/tokens** com resumos longos: mitigar com truncamento e limite de quantidade.
- Conceito de **runs** ainda não existe; memória hard por “resumos de conversas” é o MVP — evolução futura pode migrar para runs.
- Dependência de decisões de produto sobre geração automática de resumos (quando/disparador).

## 14. Decisões e Q&As (entrevista)

- **Q:** O que são guardrails? **A:** Regras para o agente responder **apenas** com base nas instruções definidas na criação (escopo). MVP = reforço por texto no prompt.
- **Q:** Especialização? **A:** Combinada com **memórias + tools + MCPs**.
- **Q:** Memória hard? **A:** MVP = **resumos de conversas salvos no banco** (persistidos). Referência a “histórico de runs” fica como direção futura (não implementado como entidade de run nesta spec, salvo decisão posterior).
- **Q:** Memória soft? **A:** **Dentro da conversa atual** (contexto de execução), usando o histórico já mantido pelo chat.
- **Q:** Quando gerar resumo hard? **A:** A definir na implementação (manual/automático); registrar na PR/ADR se houver decisão arquitetural.
- **Q:** Onde injetar? **A:** No **system prompt** (junto a guardrails e instructions), com limites de tamanho.

## 15. Referências

- `.docs/ARCHITECTURE.md` (chat, persistência, limites atuais como `MAX_CONTEXT_MESSAGES`)
- `apps/api/src/chat/*` (montagem de prompt e streaming)
- `apps/api/prisma/schema.prisma` (modelo atual de conversas/mensagens)
- `.specs/007-agent-to-agent-orchestration-mcp.md` (contexto de fluxos multi-agente, se memória for estendida depois)
- `.docs/RULES.md`, `.docs/QA.md`
