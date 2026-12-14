export interface SlashCommandDefinition {
  /** Stable id used to bind an action handler. */
  id: string;
  /** Command name without the leading slash (e.g. "nova"). */
  name: string;
  /** Short pt-BR description shown in the popup. */
  description: string;
  /** Whether the command requires arguments after selection. */
  requiresArgs: boolean;
}

export interface ResolvedSlashCommand extends SlashCommandDefinition {
  /** When false, the command is visible but cannot be executed. */
  enabled: boolean;
  /** Action to run for no-arg commands. */
  run?: () => void;
}

export const GLOBAL_CHAT_COMMANDS: readonly SlashCommandDefinition[] = [
  {
    id: "new-conversation",
    name: "nova",
    description: "Iniciar uma nova conversa",
    requiresArgs: false,
  },
  {
    id: "clear-input",
    name: "clear",
    description: "Limpar o texto do campo de mensagem",
    requiresArgs: false,
  },
  {
    id: "go-agents",
    name: "agentes",
    description: "Chamar agente (filtrar/selecionar; roteador continua ativo)",
    requiresArgs: false,
  },
  {
    id: "go-model",
    name: "model",
    description: "Abrir agentes para ver/configurar modelos",
    requiresArgs: false,
  },
  {
    id: "retry-last",
    name: "retry",
    description: "Reenviar a última mensagem",
    requiresArgs: false,
  },
  {
    id: "copy-slug",
    name: "slug",
    description: "Copiar o identificador do agente atual (ou /chat)",
    requiresArgs: false,
  },
] as const;

export function filterSlashCommands(
  commands: readonly ResolvedSlashCommand[],
  query: string,
): ResolvedSlashCommand[] {
  const normalizedQuery = query.toLowerCase();
  return commands.filter((command) =>
    `/${command.name}`.toLowerCase().startsWith(normalizedQuery),
  );
}

export function isSlashCommandContext(
  value: string,
  cursor: number | null | undefined,
): boolean {
  if (!value.startsWith("/")) return false;
  const safeCursor = cursor ?? value.length;
  const firstTokenEnd = value.search(/\s/);
  const commandEnd = firstTokenEnd === -1 ? value.length : firstTokenEnd;
  return safeCursor >= 0 && safeCursor <= commandEnd;
}
