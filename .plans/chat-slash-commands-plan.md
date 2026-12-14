# Plano — chat-slash-commands

## Problema

O composer do chat global (`/chat`) não oferece descoberta/acionamento rápido de comandos por teclado. O usuário precisa de slash commands com popup filtrável e navegação por teclado.

Spec: `.specs/chat-slash-commands.md` (confirmada).

## Abordagem

- Implementar tudo no `apps/web/src/features/chat-global/` (sem backend).
- Criar registro local/estático tipado de comandos (`commands.ts`) com o comando inicial `/nova`.
- Criar componente `SlashCommandPopup` (listbox acessível) e integrar no `ChatComposer`.
- Manter `ChatGlobalPage` como dono da ação `startNewConversation()`; o composer apenas dispara callbacks.
- Sem dependências novas.

## Passos de implementação

1. **Registro de comandos** (`features/chat-global/commands.ts`)
   - Tipo `SlashCommand` (`name`, `description`, `requiresArgs`, `execute`/id de ação) e lista `GLOBAL_CHAT_COMMANDS` (ou factory com handlers).
   - Incluir `/nova` (sem args, descrição pt-BR).

2. **Popup** (`features/chat-global/ui/slash-command-popup.tsx`)
   - Renderiza lista filtrada (`role="listbox"`, itens `role="option"`, `aria-selected`).
   - Destaque do item ativo; clique seleciona.

3. **Composer** (`features/chat-global/ui/chat-composer.tsx`)
   - Detectar modo comando: valor começa com `/` e cursor no 1º token.
   - Filtrar por prefixo case-insensitive; fechar quando sem match/fora de contexto/Esc/clique fora/seleção.
   - Teclado: ArrowUp/Down (wrap-around), Enter/Tab selecionam (preventDefault, sem submit), Esc fecha, respeita `isComposing`.
   - Seleção: sem args => executa ação + limpa draft; com args => preenche `/<name> ` e posiciona cursor ao final.
   - `/nova` bloqueado quando busy (mesmo guarda do `+`).
   - `aria-activedescendant` no textarea; ids estáveis para opções.

4. **Página** (`features/chat-global/ui/chat-global-page.tsx`)
   - Sem mudança estrutural (reutiliza `startNewConversation`); apenas garantir que o composer recebe o necessário (já recebe `onNewConversation`).

5. **Testes** (`features/chat-global/ui/chat-composer.test.tsx`)
   - Abrir com `/`, filtrar, sem match, setas com wrap-around, Enter/Tab/click selecionam, Esc fecha preservando texto, `/nova` executa e limpa, não abre no meio do texto, não executa quando busy, Enter sem popup envia mensagem.

6. **QA**: `bun run lint`, `bun run check-types`, `bun run --filter=web test`, `bun run build`.

## Critérios de aceite

Mapeados aos CA-01..CA-14 da spec `.specs/chat-slash-commands.md`.

## Q&As (feature-concept)

- Escopo: só `/chat` global (A). Confirmado.
- Comandos iniciais: apenas `/nova` (MVP), registro extensível. Confirmado.
- Seleção: completa; sem args executa imediatamente; com args posiciona cursor após comando. (A). Confirmado.
- Abertura/fechamento/filtro: prefixo case-insensitive no 1º token; fecha em Esc/clique fora/sem match/perda de contexto. Confirmado.
- Teclado/a11y: ↑/↓ wrap-around, Enter/Tab selecionam, Esc fecha, click seleciona, listbox/option + `aria-activedescendant`. Confirmado.
- Args/extensibilidade: sem args agora; registro local estático tipado. Confirmado.
- Fora de escopo: sem backend/config remota/`/` no meio do texto. Confirmado.

Decisões/defaults: item ativo reseta ao primeiro ao filtrar/reabrir; `/nova` respeita guarda de busy igual ao botão `+`; sem novas dependências.
