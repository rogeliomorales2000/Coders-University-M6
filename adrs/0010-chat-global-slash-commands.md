# ADR 0010: Slash commands locais no composer do chat global

- **Status:** aceito
- **Data:** 2026-12-14
- **Spec:** [`.specs/chat-slash-commands.md`](../.specs/chat-slash-commands.md)

## Contexto

O chat global (`/chat`) tinha apenas o botão `+` para iniciar nova conversa. O operador pediu uma forma de descobrir e acionar comandos por teclado no próprio composer, com popup filtrável e navegação por setas.

Era necessário decidir onde o comportamento vive (frontend x backend), como os comandos são registrados e como a seleção interage com o envio de mensagem (Enter).

## Decisão

1. **Somente frontend (sem backend).** Os slash commands são uma interação de UI do composer em `apps/web/src/features/chat-global/`; não há endpoint, protocolo SSE ou persistência nova.
2. **Registro local/estático e tipado.** Comandos ficam em `features/chat-global/commands.ts` (`SlashCommandDefinition` + `GLOBAL_CHAT_COMMANDS`) com `name`, `description`, `requiresArgs` e `id` estável. A resolução de ação é feita no composer por mapa de handlers (ex.: `new-conversation` → `onNewConversation`).
3. **Gatilho restrito ao primeiro token.** O popup só abre quando o valor começa com `/` e o cursor está no primeiro token; filtro por prefixo case-insensitive. `/` no meio do texto não dispara.
4. **Precedência de teclado.** Com popup aberto, `ArrowUp/Down` navegam (wrap-around), `Enter`/`Tab` selecionam e `Esc` fecha; `Enter` não envia mensagem. Sem popup, o comportamento original do composer é preservado.
5. **Modelo de execução por tipo de comando.** Comando sem argumentos executa imediatamente e limpa o input; comando com argumentos completa `/<nome> ` e mantém o cursor para o usuário completar. O comando inicial `/nova` é sem argumentos e reutiliza a ação existente de nova conversa, respeitando o estado busy.
6. **Acessibilidade.** Popup com `role="listbox"` e opções `role="option"`; textarea expõe `role="combobox"`, `aria-expanded`, `aria-controls` e `aria-activedescendant`.

## Consequências

- **Positivas:** descoberta rápida por teclado; baixo risco (sem mudança de API); fácil estender com novos comandos locais; comportamento consistente com o botão `+`.
- **Negativas/limites:** comandos são fixos no código (sem configuração por usuário); apenas o `/chat` global recebe o recurso nesta entrega; não há comandos com argumentos ainda.
- **Mitigação:** registro tipado e testes de UI cobrem teclado/filtro/execução para evitar regressão no envio por Enter.

## Referências

- [`apps/web/src/features/chat-global/commands.ts`](../apps/web/src/features/chat-global/commands.ts)
- [`apps/web/src/features/chat-global/ui/chat-composer.tsx`](../apps/web/src/features/chat-global/ui/chat-composer.tsx)
- [`apps/web/src/features/chat-global/ui/slash-command-popup.tsx`](../apps/web/src/features/chat-global/ui/slash-command-popup.tsx)
- [`apps/web/src/features/chat-global/ui/chat-composer.test.tsx`](../apps/web/src/features/chat-global/ui/chat-composer.test.tsx)
