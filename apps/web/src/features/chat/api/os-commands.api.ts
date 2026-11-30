import { apiRequest } from "@/lib/api-client";

export interface OsCommandApproval {
  id: string;
  conversationId: string;
  agentId: string;
  messageId: string | null;
  command: string;
  reason: string | null;
  status:
    "PENDING" | "APPROVED" | "DENIED" | "EXECUTED" | "FAILED" | "CANCELED";
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  exitCode: number | null;
  stdout: string | null;
  stderr: string | null;
  errorMessage: string | null;
  durationMs: number | null;
  cwdUsed: string | null;
  timeoutMs: number | null;
}

export interface OsCommandApprovalListResponse {
  data: OsCommandApproval[];
}

export function listPendingOsCommandApprovals(
  conversationId: string,
): Promise<OsCommandApprovalListResponse> {
  return apiRequest<OsCommandApprovalListResponse>(
    `/conversations/${encodeURIComponent(conversationId)}/os-command-approvals?status=PENDING`,
  );
}

export function approveOsCommandApproval(
  conversationId: string,
  id: string,
): Promise<OsCommandApproval> {
  return apiRequest<OsCommandApproval>(
    `/conversations/${encodeURIComponent(conversationId)}/os-command-approvals/${encodeURIComponent(id)}/approve`,
    { method: "POST" },
  );
}

export function denyOsCommandApproval(
  conversationId: string,
  id: string,
  reason?: string,
): Promise<OsCommandApproval> {
  return apiRequest<OsCommandApproval>(
    `/conversations/${encodeURIComponent(conversationId)}/os-command-approvals/${encodeURIComponent(id)}/deny`,
    {
      method: "POST",
      body: reason ? { reason } : undefined,
    },
  );
}
