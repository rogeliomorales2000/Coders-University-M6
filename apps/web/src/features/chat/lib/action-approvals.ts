import type { AgentActionApproval } from "../api/action-approvals.api";

const MAX_SUMMARY_LENGTH = 600;

function truncate(value: string, max = MAX_SUMMARY_LENGTH) {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function stringify(value: unknown) {
  try {
    const serialized = JSON.stringify(value, null, 2);
    return serialized === undefined ? String(value) : serialized;
  } catch {
    return String(value);
  }
}

function asString(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

export interface ActionApprovalDescription {
  label: string;
  detail: string;
}

export function describeActionApproval(
  approval: Pick<AgentActionApproval, "type" | "payload">,
): ActionApprovalDescription {
  const payload = approval.payload ?? {};

  switch (approval.type) {
    case "MCP_TOOL_CALL": {
      const toolName = asString(payload.toolName) || "tool";
      const serverId = asString(payload.serverId);
      const args = payload.args ?? {};
      return {
        label: `MCP · ${toolName}`,
        detail: truncate(
          `Servidor: ${serverId}\nArgumentos:\n${stringify(args)}`,
        ),
      };
    }
    case "INTERNAL_TOOL": {
      const query = asString(payload.query);
      return {
        label: "Busca web",
        detail: truncate(query || "Consulta sem texto."),
      };
    }
    case "AGENT_DELEGATION": {
      const targetAgentId = asString(payload.targetAgentId);
      const message = asString(payload.message);
      return {
        label: "Delegação para outro agente",
        detail: truncate(`Agente: ${targetAgentId}\nMensagem: ${message}`),
      };
    }
    default:
      return {
        label: "Ação do agente",
        detail: truncate(stringify(payload)),
      };
  }
}

export function summarizeActionResult(result: unknown) {
  if (result === null || result === undefined) return "Sem resultado.";
  if (typeof result === "string") return truncate(result);
  return truncate(stringify(result));
}
