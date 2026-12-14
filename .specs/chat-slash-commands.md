---
title: Slash commands no chat global
status: rascunho
created: 2026-12-14
updated: 2026-12-14
owner: solicitante (chat)
type: feature
---

# Slash commands no chat global

## 1. Contexto e problema

O chat global (`/chat`, `apps/web/src/features/chat-global/`) permite enviar prompts que são roteados automaticamente para um agente. Hoje a única ação rápida disponível no composer é o botão **+** (nova conversa). Não existe um mecanismo de comandos digitáveis.

O usuário precisa de uma forma rápida de descobrir e acionar comandos diretamente pelo teclado, sem depender de botões: ao digitar `/` no campo de mensagem, um popup deve listar comandos disponíveis, filtrar conforme a digitação e permitir seleção por teclado.

Arquivos afetados (existentes):

- `apps/web/src/features/chat-global/ui/chat-composer.tsx` — composer atual (textarea, Enter envia, Shift+Enter quebra linha, botão `+`).
- `apps/web/src/features/chat-global/ui/chat-global-page.tsx` — estado `draft`/busy e ação `startNewConversation()`.
- `apps/web/src/features/chat-global/types.ts` — constantes do chat global.

Nenhum item desta spec depende de funcionalidade "Alvo" do `ARCHITECTURE.md`; é evolução de UI no frontend existente (`apps/web`).

## 2. Objetivo

Permitir que o operador dispare comandos do chat global digitando `/` no composer, com descoberta por popup filtrável e navegação por teclado, reduzindo atrito para ações frequentes (começando por nova conversa).

## 3. Escopo

### 3.1 Inclui

- Popup de comandos no composer do chat global (`/chat`) ao digitar `/` como primeiro token do input.
- Lista de comandos filtrada por prefixo (case-insensitive) conforme a digitação.
- Navegação por teclado: ↑/↓ (com wrap-around), Enter seleciona, Esc fecha, Tab seleciona.
- Seleção por clique do mouse.
- Comportamento de seleção: completar o comando no input; se o comando não exige argumentos, executar imediatamente; se exigir argumentos, posicionar o cursor após o comando para o usuário completar.
- Comandos iniciais: `/nova` (nova conversa), `/clear` (limpar input), `/agentes` (ir para agentes), `/model` (abrir agentes/modelos), `/retry` (reenviar última mensagem), `/slug` (copiar identificador do agente atual ou `/chat`).
- Registro local/estático e tipado de comandos no frontend, fácil de estender.
- Semântica de acessibilidade do popup (listbox/option, `aria-activedescendant`, item ativo destacado).
- Estados de abertura/fechamento coerentes (Esc, clique fora, sem match, seleção, perda do contexto do comando).
- Testes de UI (Vitest + Testing Library) cobrindo filtro, teclado, seleção e execução.

### 3.2 Não inclui

- Slash commands no chat por agente (`AgentChatPanel` / aba Chat do detalhe) — fora desta entrega.
- Execução de comandos pelo backend ou novo protocolo/endpoint na API.
- Comandos configuráveis por usuário/administrador.
- Disparo do popup por `/` no meio do texto (apenas quando `/` é o comando no início do input).
- Comandos com argumentos nesta entrega (o modelo de dados/execução deve prever, mas nenhum comando com argumento será registrado agora).
- Autocomplete de menções, emojis ou outros prefixos além de `/`.
- Persistência do histórico de comandos.

## 4. Personas e fluxos principais

**Persona:** operador interno que usa o chat global para falar com agentes.

### Fluxo principal — selecionar comando por teclado

1. Operador foca o composer do `/chat` e digita `/`.
2. O popup abre acima do composer listando os comandos disponíveis (ex.: `/nova`).
3. Operador continua digitando (ex.: `/n`) e a lista filtra por prefixo, case-insensitive.
4. Operador navega com ↑/↓ até o comando desejado (item ativo destacado).
5. Operador pressiona Enter.
6. O comando é completado: como `/nova` não exige argumentos, a ação é executada imediatamente (nova conversa, equivalente ao botão `+`) e o input é limpo; o popup fecha.

### Fluxo alternativo — selecionar por clique

1. Operador digita `/` e vê o popup.
2. Clica em um comando.
3. O mesmo comportamento de "completar/executar" do fluxo principal ocorre.

### Fluxo alternativo — comando com argumentos (regra futura, suportada pelo modelo)

1. Operador seleciona um comando que exige argumentos.
2. O input é preenchido com `/<comando> ` (com espaço) e o cursor fica ao final.
3. O popup fecha; o operador digita os argumentos e envia manualmente (Enter).

### Fluxos de fechamento/erro

- **Esc:** fecha o popup sem alterar o texto digitado.
- **Apagar o `/` ou sair do contexto de comando:** popup fecha.
- **Nenhum comando corresponde ao filtro:** popup não é exibido (ou fecha se já estava aberto).
- **Clique fora do popup/composer:** popup fecha.
- **Chat ocupado (`isRouting`/`isStreaming`):** comandos que executam ação (como `/nova`) respeitam o mesmo bloqueio do botão equivalente; `/nova` não executa enquanto busy (o botão `+` já é desabilitado nesse estado). O popup pode abrir, mas a seleção de comando bloqueado não dispara a ação.

## 5. Requisitos funcionais

- **RF-01** — Detectar modo "slash command" quando o valor do composer começa com `/` e o cursor está no primeiro token (comando).
- **RF-02** — Exibir um popup ancorado ao composer (acima) com a lista de comandos quando o modo slash command estiver ativo e houver ao menos um comando correspondente.
- **RF-03** — Filtrar comandos por prefixo case-insensitive do texto digitado (incluindo a `/`), em tempo real a cada alteração do input.
- **RF-04** — Navegação por teclado no popup: `ArrowDown` move para o próximo item, `ArrowUp` para o anterior, com wrap-around.
- **RF-05** — `Enter` seleciona o item ativo quando o popup está aberto (e não envia a mensagem). `Tab` também seleciona o item ativo.
- **RF-06** — `Escape` fecha o popup sem modificar o texto.
- **RF-07** — Clique em um item seleciona o comando.
- **RF-08** — Ao selecionar: substituir o draft pelo comando; se `requiresArgs=false`, executar a ação do comando imediatamente e limpar o input; se `requiresArgs=true`, preencher `/<name> ` e manter foco/cursor ao final para o usuário completar.
- **RF-09** — Registrar comandos locais (sem argumentos) com nome/descrição pt-BR e handler por id: `/nova` (nova conversa, equivalente a `startNewConversation()`), `/clear` (limpa o input), `/agentes` (abre picker de agentes ativos, filtra por nome e define agente preferido; o roteador continua ativo), `/model` (navega para `/agents`), `/retry` (reenvia a última mensagem do usuário, quando houver e sem busy), `/slug` (copia o id do agente atual ou `/chat`).
- **RF-10** — O registro de comandos deve ser local, estático e tipado (estrutura única que define nome, descrição, `requiresArgs` e handler), permitindo adicionar novos comandos sem alterar a lógica do popup.
- **RF-11** — Enquanto `isRouting` ou `isStreaming` for verdadeiro, comandos cuja ação conflita com o estado busy (incluindo `/nova`) não devem ser executados; o comportamento deve ser consistente com o botão `+` (desabilitado em busy).
- **RF-12** — O popup fecha ao perder o contexto de comando (input não começa mais com `/` no primeiro token, ou cursor saiu do primeiro token).

## 6. Regras de negócio

- **RN-01** — O gatilho do popup é exclusivamente o primeiro token iniciado por `/` no início do input (posição 0). `/` em qualquer outra posição não abre o popup.
- **RN-02** — A comparação de filtro é case-insensitive e baseada em prefixo do comando (ex.: `/N` casa com `/nova`).
- **RN-03** — Quando não houver correspondências, o popup não deve ser exibido.
- **RN-04** — Só pode haver um item ativo por vez; ao reabrir/filtrar, o item ativo volta para o primeiro da lista filtrada.
- **RN-05** — `Enter` dentro do popup tem precedência sobre o envio da mensagem; `Shift+Enter` não é usado pelo popup (continua sendo quebra de linha, mas como o modo comando é de linha única no início, o comportamento esperado é: enquanto popup aberto, Enter seleciona).
- **RN-06** — A execução de `/nova` equivale exatamente à ação "Nova conversa" existente (`startNewConversation()`): aborta stream em andamento? Não — o botão `+` é desabilitado quando busy; portanto `/nova` segue a mesma guarda (`!isBusy`). Resultado: limpa thread/estado local conforme implementação atual.
- **RN-07** — Comandos são definidos em código (frontend), sem configuração remota nesta entrega.
- **RN-08** — O limite de caracteres do composer (`MAX_MESSAGE_LENGTH`) permanece inalterado.

## 7. Modelo de dados

Não há alteração de schema, banco ou API.

### 7.1 Tipo local (frontend) — registro de comando

Estrutura sugerida (nomes indicativos; implementação pode ajustar):

| Campo          | Tipo                    | Obrigatório | Descrição                                                              |
| -------------- | ----------------------- | ----------- | ---------------------------------------------------------------------- |
| `name`         | `string`                | sim         | Nome sem espaços, usado após `/` (ex.: `nova`). Identificador estável. |
| `description`  | `string`                | sim         | Descrição curta em pt-BR exibida no popup.                             |
| `requiresArgs` | `boolean`               | sim         | Se exige argumentos após o comando.                                    |
| `execute`      | `() => void` ou handler | sim         | Ação executada quando o comando não exige args.                        |
| `enabled`      | `boolean` ou função     | não         | Permite desabilitar por contexto (ex.: busy). Default: habilitado.     |

O registro é uma lista/array exportada por um módulo dedicado (ex.: dentro de `features/chat-global/`), consumida pelo composer.

## 8. Contratos/API

Nenhum endpoint novo ou alterado. A feature é exclusivamente de UI no `apps/web`.

Interfaces/eventos internos relevantes:

- O composer passa a precisar coordenar: estado do draft, estado de abertura do popup, item ativo, e callback de execução de comando.
- A página (`chat-global-page.tsx`) fornece a ação `onNewConversation` já existente; o comando `/nova` deve reutilizá-la.

## 9. Arquitetura e organização

- **App tocado:** `apps/web` (único).
- **Localização:** manter dentro de `apps/web/src/features/chat-global/` (feature existente). Possíveis arquivos novos: registro de comandos (ex.: `commands.ts`) e componente do popup (ex.: `ui/slash-command-popup.tsx`), conforme organização do time.
- **Padrões:** React + TypeScript strict, Tailwind v4 + tokens semânticos (`bg-card`, `border-border`, `text-muted-foreground`, `text-primary` etc.), sem cores literais soltas. Componentes acessíveis.
- **Composição:** `ChatComposer` continua responsável pelo input; pode receber a lista de comandos e handlers, ou encapsular a lógica de popup mantendo a API do composer clara.
- **Dependências:** não adicionar dependências novas; implementar com React/DOM e utilitários já presentes.
- **Estado:** local ao composer (estado de popup/seleção) — sem TanStack Query, sem store global.
- **Acessibilidade:** popup com `role="listbox"`, itens com `role="option"` e `aria-selected`; input com `aria-activedescendant` apontando para o item ativo; navegação de foco previsível (foco permanece no textarea).

## 10. Requisitos não funcionais

- **Acessibilidade:** navegação completa por teclado; popup anunciado de forma compreensível (listbox/option); contraste via tokens do tema; foco visível no item ativo.
- **Responsividade:** popup funciona em viewport mobile (posicionado acima do composer, sem overflow horizontal, tocável).
- **Performance:** filtragem local síncrona sobre lista pequena (sem debounce necessário).
- **i18n:** textos em pt-BR.
- **Segurança:** nenhum `dangerouslySetInnerHTML`; sem HTML cru. Comandos não executam nada além de handlers locais previstos.
- **Compatibilidade:** segue stack do `apps/web` (React 19, Vite 8, TS strict).

## 11. Critérios de aceite

- **CA-01** — Com o foco no composer do `/chat`, digitar `/` (como primeiro caractere) abre o popup listando os comandos registrados (incluindo `/nova`) com descrição.
- **CA-02** — Digitar `/n` (ou `/no`, `/nova`, case-insensitive) mantém `/nova` visível; digitar um prefixo sem correspondência (ex.: `/xyz`) não exibe o popup.
- **CA-03** — `ArrowDown`/`ArrowUp` movem o destaque do item ativo com wrap-around (com mais de 1 comando; com 1, permanece no único).
- **CA-04** — Pressionar `Enter` com o popup aberto seleciona o comando ativo e **não** envia uma mensagem de chat.
- **CA-05** — Selecionar `/nova` (sem args) executa a ação de nova conversa (mesmo efeito do botão `+`: limpa thread/estado da conversa global) e limpa o input; o popup fecha.
- **CA-06** — Pressionar `Esc` fecha o popup e preserva o texto atual do input.
- **CA-07** — Clicar em um comando no popup o seleciona (mesmo efeito do Enter).
- **CA-08** — `Tab` com popup aberto seleciona o comando ativo.
- **CA-09** — Clicar fora do popup/composer fecha o popup.
- **CA-10** — Quando `isRouting` ou `isStreaming` é verdadeiro, `/nova` não é executado (consistente com o botão `+` desabilitado); não há envio acidental de mensagem.
- **CA-11** — O popup não aparece quando `/` é digitado no meio do texto (não é o primeiro token/posição 0).
- **CA-12** — O popup expõe semântica de listbox/option e o textarea referencia o item ativo (`aria-activedescendant`); navegação por teclado funciona sem perder foco do textarea.
- **CA-13** — Em viewport mobile, o popup permanece visível/acessível acima do composer sem quebrar o layout.
- **CA-14** — Testes de UI cobrem: abrir/filtrar/fechar, navegação por teclado, seleção por Enter/click/Tab, execução de `/nova`, e não-disparo no meio do texto.

## 12. Testes e QA

### Testes previstos (apps/web)

- **Unitário/integração de componente (Vitest + Testing Library):** `chat-composer` (ou teste dedicado do popup) cobrindo:
  - abre ao digitar `/`;
  - filtra por prefixo case-insensitive;
  - sem match => não mostra popup;
  - ArrowUp/Down com wrap-around;
  - Enter seleciona (não submete form/mensagem);
  - Tab seleciona;
  - Esc fecha e preserva texto;
  - clique seleciona;
  - `/nova` dispara `onNewConversation` e limpa input;
  - não abre quando `/` não está no início;
  - respeita estado busy.
- **Ajuste dos testes existentes do composer** (se houver) para não regredir envio por Enter/Shift+Enter.

### Portões (conforme `.docs/QA.md`)

- `bun run lint`
- `bun run check-types`
- `bun run --filter=web test`
- `bun run build`

Validação manual (registrar no relatório de implementação):

- Em `bun run --filter=web dev` (modo mock), abrir `/chat`, digitar `/`, navegar com setas, selecionar `/nova` por Enter e por clique; confirmar que a thread reinicia.
- Confirmar que Enter sem popup aberto continua enviando mensagem normalmente.
- Confirmar comportamento em viewport mobile (DevTools).

## 13. Riscos e dependências

- **Conflito Enter para enviar vs Enter para selecionar:** risco de regressão no envio de mensagens. Mitigação: quando popup aberto, Enter/Tab devem ser tratados como seleção (preventDefault + stop da submissão); cobrir com teste.
- **Composição de IME (`isComposing`):** já tratada no composer atual para Enter; manter o respeito a `isComposing` para não interferir em IMEs.
- **Evolução para comandos com argumentos:** modelo de registro já prevê `requiresArgs`; ao adicionar o primeiro comando com args, validar o fluxo de "completar + cursor ao final" com teste.
- **Foco/teclado em mobile:** teclados virtuais variam; garantir que seleção por toque funcione (click/tap) além do teclado.
- **Dependência implícita do comportamento de `startNewConversation()`:** a ação de `/nova` reutiliza a função existente; qualquer mudança futura nessa função se reflete no comando (desejável).

## 14. Decisões e Q&As

Origem: entrevista `feature-concept` (2026-12-14) + confirmação do solicitante.

1. **Onde aplicar?**
   - Pergunta: só no `/chat` global ou também no chat por agente?
   - Resposta: **A — só no chat global `/chat` (`features/chat-global`)**. Chat por agente fica para depois.
2. **Quais comandos iniciais?**
   - Pergunta: quais comandos entram na entrega?
   - Resposta: **apenas `/nova`** (MVP), com registro preparado para novos comandos.
   - Atualização (follow-up, 2026-12-14): solicitada inclusão de `/clear`, `/agentes`, `/model`, `/retry`, `/slug`. Defaults aplicados: `/clear` limpa o input; `/agentes` abre picker de agentes e define agente preferido (roteador continua ativo); `/model` navega para `/agents`; `/retry` reenvia a última mensagem do usuário; `/slug` copia o id do agente atual (ou `/chat`).
3. **O que "selecionar e completar" faz?**
   - Pergunta: preencher só, ou preencher e executar?
   - Resposta: **A — completar o comando no input; se não exige argumentos, executa imediatamente; se exige argumentos, posiciona cursor após o comando para completar**.
4. **Abertura/fechamento/filtro?**
   - Pergunta: confirma gatilho por `/` no início, filtro por prefixo case-insensitive, fechamento por Esc/clique fora/sem match/perda de contexto?
   - Resposta: **confirmado**.
5. **Teclado e acessibilidade?**
   - Pergunta: ↑/↓ com wrap-around, Enter seleciona, Esc fecha, Tab seleciona, click seleciona, listbox/option + `aria-activedescendant`?
   - Resposta: **confirmado**.
6. **Argumentos e extensibilidade?**
   - Pergunta: comandos com args agora? registro local/estático?
   - Resposta: **sem argumentos agora; registro local/estático tipado no frontend**. Confirmado.
7. **Fora de escopo?**
   - Pergunta: sem backend/config remota/`/` no meio do texto?
   - Resposta: **confirmado**.

Defaults aceitos (registrados): wrap-around na navegação; item ativo reseta para o primeiro ao filtrar; `/nova` bloqueado quando busy (mesmo guarda do botão `+`); sem dependências novas.

## 15. Referências

- `.specs/chat-global-auto-route.md` — spec do chat global (contexto da tela `/chat`).
- `.specs/003-agent-chat.md` — referência de estilo de spec e padrões do chat.
- `apps/web/src/features/chat-global/ui/chat-composer.tsx` — composer atual (ponto principal de mudança).
- `apps/web/src/features/chat-global/ui/chat-global-page.tsx` — estado/ação `startNewConversation()`.
- `apps/web/src/features/chat-global/types.ts` — constantes.
- `apps/web/src/components/app-shell/sidebar.tsx` — navegação (contexto; sem mudança prevista).
- `.docs/ARCHITECTURE.md` — confirma `apps/web` como implementado.
- `.docs/QA.md` — portões de qualidade.
