# 007 — Conversas entre agentes (multi-turn) com orquestração de MCP e execução local no usuário

**Status:** Rascunho  
**Data:** 2026-11-27  
**Relacionado:** `004-web-search-google-scrape.md`, `005-os-command-execution-with-approval.md`, `006-mcp-servers-config.md`

## Contexto

Hoje o produto oferece chat **usuário ↔ agente** (uma conversa por agente) e tools integradas ao loop do chat (busca web, proposta de comando SO com aprovação na UI, descoberta/uso de MCPs pelo backend). Não existe comunicação estruturada **agente ↔ agente** nem um modelo em que agentes deleguem entre si com histórico/auditoria no produto.

O pedido desta spec é permitir que **agentes conversem entre si em múltiplas rodadas** para resolver a pergunta do usuário, com o **resultado final** apresentado ao usuário, e que **MCPs e obrigações** (incluindo compliance) sejam controlados/orquestrados pelos agentes, com **aprovação do usuário quando necessário** feita **no mesmo chat** (aguardando resposta). Além disso, ações de **execução no sistema operacional** devem ocorrer na **máquina do usuário final** (cliente), e não no host do servidor da API.

## Objetivo

- Permitir que, a partir de uma interação iniciada pelo **usuário**, agentes realizem **conversas multi-turn entre si** (qualquer agente pode chamar/outro, conforme política definida no MVP) até produzir uma **resposta final** ao usuário.
- Tornar os **agentes responsáveis pela orquestração** de uso de **MCPs configurados** e pelo cumprimento de **obrigações/compliance** definidas (ex.: instruções do agente), incluindo **perguntas ao usuário para aprovação** no mesmo chat quando aplicável.
- Definir limites e guardrails (loops, turnos, tempo) para o MVP.
- Estabelecer a direção de que **execução no SO ocorre no cliente do usuário** (não no servidor), exigindo desenho de canal de execução local.

## Escopo (MVP proposto)

### Incluído

- Disparo **somente pelo usuário** (ex.: mensagem no chat de um agente “orquestrador” ou comando explícito para delegar). Não é MVP: agentes iniciando sozinhos, nem agendas automáticas como gatilho principal.
- Conversas **multi-turn agente↔agente** dentro de um **mesmo fluxo de resposta** à pergunta do usuário.
- **Qualquer agente pode invocar/conversar com outro agente** (sem lista fixa obrigatória no MVP), sujeito a limites e à existência do agente.
- O **resultado final** exibido ao usuário é a síntese/conclusão do fluxo (com transparência opcional do histórico entre agentes — ver Open Questions).
- **MCPs**: agentes podem utilizar MCPs **configurados no sistema** conforme política do MVP (ex.: acesso aos MCPs disponíveis para o contexto do fluxo), com orquestração feita pelo(s) agente(s).
- **Obrigações/compliance**: agentes devem seguir instruções/obrigações definidas (prompt/config do agente). Quando uma ação exigir **aprovação do usuário** (política/compliance), o agente deve **perguntar no chat** e **aguardar resposta** antes de prosseguir.
- **Limites** (MVP): número máximo de **hops/turnos entre agentes** por requisição do usuário, **timeout** global do fluxo, e proteção básica contra **loops** (ex.: mesma aresta repetida em excesso). Valores exatos a definir.
- **Execução no SO no cliente do usuário**: a execução de comandos/ações “no SO do usuário” deve ocorrer no **ambiente local do usuário** (ex.: app/cliente desktop ou canal seguro equivalente), **não** no host da API. O servidor pode apenas **propor/planejar** solicitações que o cliente executa após consentimento, conforme modelo de confiança definido.

### Fora de escopo (explícito)

- Execução automática de comandos no SO no servidor da API como caminho padrão para este fluxo (substituído pela direção “cliente do usuário”; migração do comportamento atual da spec 005 deve ser planejada à parte).
- Marketplace de agentes, permissões finas por tenant além do já existente, ou UI completa de “grafo” de agentes no MVP (salvo necessidade mínima).
- Garantir “ordem perfeita” de ferramentas em todos os modelos locais sem testes; comportamento depende do modelo e do prompt.

## Requisitos funcionais (resumo)

1. **Entrada do usuário** inicia um fluxo que pode envolver **N agentes** em cadeia/diálogo multi-turn, com persistência/auditoria suficiente para depuração (detalhe em Open Questions).
2. **Chamada entre agentes**: mecanismo definido (interna no backend, ou via tool que o modelo invoca) para que um agente solicite ajuda/resposta a outro agente, recebendo resposta estruturada ou texto, respeitando limites. O contrato mínimo deve registrar: agente origem, agente destino, payload/resumo, timestamp e resultado.
3. **MCP**: agentes podem descobrir e invocar tools MCP disponíveis no contexto do fluxo, seguindo regras de segurança e obrigações (incluindo pedir aprovação no chat quando exigido por política/compliance). No MVP pode-se partir de “MCPs configurados acessíveis no fluxo”, com ressalva de risco documentada.
4. **Aprovação no chat (pausa explícita)**: quando exigida, o fluxo entra em estado de espera (ex.: `awaiting_user_approval`), o agente apresenta ao usuário a pergunta/contexto no mesmo chat, e **não prossegue** até receber resposta do usuário. A resposta é validada e incorporada ao contexto do agente que aguardava; em recusa, o comportamento padrão deve ser definido (abortar o passo ou o fluxo — ver Open Questions).
5. **Execução local (SO)**: qualquer operação que modifique ou inspecione o SO do usuário deve ser executada no **cliente do usuário** (fora do host da API). O servidor pode enviar instruções/solicitações ao cliente; o cliente exige confirmação local quando aplicável e reporta resultado. O backend **não** executa comandos SO do usuário neste modelo.
6. **Limites**: configurar e aplicar máximos de turnos/hops entre agentes por requisição, timeout global do fluxo, e detecção simples de loop (ex.: repetição excessiva da mesma chamada agente A→B). Ao atingir limite, encerrar com mensagem clara ao usuário.
7. **Observabilidade mínima**: logs/auditoria de participantes, ordem/timestamps, eventos de aprovação e falhas, sem registrar segredos (tokens, conteúdo sensível de credenciais).

### Fluxo de aprovação no chat (MVP)

- O agente responsável declara que precisa de aprovação (motivo + ação proposta resumida).
- O sistema exibe a pergunta no histórico do chat e marca o fluxo como aguardando input do usuário.
- O usuário responde (ex.: “sim/não” ou instrução equivalente). A resposta é associada à solicitação pendente.
- Se **sim/aprovado**: o agente continua (pode chamar MCP, solicitar execução local ao cliente, etc., conforme política). Se **não/recusado**: o agente deve informar o usuário e seguir política definida (parar fluxo ou seguir caminho alternativo seguro).

### Implicações para a spec 005 (comandos SO)

- A `005-os-command-execution-with-approval.md` descreve aprovação e execução **no servidor da API**. Com esta spec 007, o direcionamento é **execução no cliente do usuário**. A 005 deve ser revisada/reescrita ou marcada como **legado para esse fluxo** quando a execução local for implementada; até lá, conviver com dois modelos exige documentação explícita.

## Riscos e considerações

- **Segurança**: delegação entre agentes aumenta superfície de prompt injection e ação indevida; MCPs e execução local exigem política clara (allowlist, escopo) e aprovação.
- **Custo e latência**: multi-turn + múltiplos agentes pode multiplicar chamadas ao modelo (Ollama local ou cloud).
- **Execução local**: requer componente cliente (app desktop/ponte) e canal seguro com backend; navegador web puro não executa comandos arbitrários no SO com segurança sem um agente local instalado.
- **Consistência**: modelos locais podem não seguir protocolos de chamada entre agentes de forma estável sem scaffolding/orquestração determinística no backend.

## Critérios de aceite (MVP sugerido)

- [ ] Usuário inicia um fluxo em que **>= 2 agentes** participam em **>= 2 turnos/hops** entre si antes da resposta final, respeitando limites configurados.
- [ ] Resposta final visível ao usuário no chat; ao exceder limites/timeout, mensagem clara e sem travar a conversa.
- [ ] Em ação que exige aprovação, o chat mostra a pergunta, o fluxo pausa, e só avança após resposta do usuário (aprovado/recusado registrado no fluxo).
- [ ] Documentação explícita: execução de comandos SO no alvo desta feature é **cliente do usuário**; comportamento da 005 no servidor é tratado como legado ou fora do escopo deste fluxo até migração.
- [ ] Decisão registrada (nesta spec ou ADR) sobre: formato de chamada entre agentes, política inicial de MCPs no fluxo, e estratégia de limites (valores padrão sugeridos).

## Open Questions

1. Formato da chamada entre agentes: tool/function calling interno orquestrado pelo backend, fila/mensagens de domínio, ou um “agente roteador” determinístico?
2. Persistência e visibilidade: histórico entre agentes gravado (onde?) e exibido ao usuário (completo, colapsado, ou só resumo final)?
3. Mapeamento de obrigações/compliance: somente texto em instruções, campos estruturados no agente, ou política externa versionada?
4. Modelo de execução local no SO: app desktop existente, novo componente local, emparelhamento/token com backend? Canal (WebSocket, long-poll, outra abordagem)?
5. Recusa de aprovação: abortar todo o fluxo, abortar apenas o passo e tentar continuar com aviso, ou devolver controle ao usuário para reescrever pedido?
6. MCPs no MVP: permitir todos os MCPs configurados no fluxo (com risco) ou exigir allowlist por agente/orquestrador desde o início?

## Referências internas

- `./.specs/005-os-command-execution-with-approval.md` (aprovação atual no servidor — a ser reconciliado com execução local)
- `./.specs/006-mcp-servers-config.md`
- `AGENTS.md`, `.docs/ARCHITECTURE.md`, `.docs/RULES.md`
