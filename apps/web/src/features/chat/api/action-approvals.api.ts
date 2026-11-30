import { apiRequest } from "@/lib/api-client";

export type AgentActionApprovalType =
  "MCP_TOOL_CALL" | "INTERNAL_TOOL" | "AGENT_DELEGATION";

export type AgentActionApprovalStatus =
  "PENDING" | "APPROVED" | "DENIED" | "EXECUTED" | "FAILED" | "CANCELED";

export interface AgentActionApproval {
  id: string;
  conversationId: string;
  agentId: string;
  messageId: string | null;
  type: AgentActionApprovalType;
  payload: Record<string, unknown>;
  status: AgentActionApprovalStatus;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  result: unknown;
  errorMessage: string | null;
  durationMs: number | null;
}

export interface AgentActionApprovalListResponse {
  data: AgentActionApproval[];
}

function basePath(conversationId: string) {
  return `/conversations/${encodeURIComponent(conversationId)}/action-approvals`;
}

export function listPendingAgentActionApprovals(
  conversationId: string,
): Promise<AgentActionApprovalListResponse> {
  return apiRequest<AgentActionApprovalListResponse>(
    `${basePath(conversationId)}?status=PENDING`,
  );
}

export function approveAgentActionApproval(
  conversationId: string,
  id: string,
): Promise<AgentActionApproval> {
  return apiRequest<AgentActionApproval>(
    `${basePath(conversationId)}/${encodeURIComponent(id)}/approve`,
    { method: "POST" },
  );
}

export function denyAgentActionApproval(
  conversationId: string,
  id: string,
  reason?: string,
): Promise<AgentActionApproval> {
  return apiRequest<AgentActionApproval>(
    `${basePath(conversationId)}/${encodeURIComponent(id)}/deny`,
    {
      method: "POST",
      body: reason ? { reason } : undefined,
    },
  );
}
