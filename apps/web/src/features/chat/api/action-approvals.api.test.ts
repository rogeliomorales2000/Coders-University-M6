import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  approveAgentActionApproval,
  denyAgentActionApproval,
  listPendingAgentActionApprovals,
} from "./action-approvals.api";

const conversationId = "0b000000-0000-4000-8000-000000000001";

describe("action-approvals.api", () => {
  it("lista pendências da conversa", async () => {
    const response = await listPendingAgentActionApprovals(conversationId);
    expect(response.data).toEqual([]);
  });

  it("chama approve e deny no endpoint da conversa", async () => {
    await expect(
      approveAgentActionApproval(conversationId, "approval-1"),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      denyAgentActionApproval(conversationId, "approval-1", "Fora do escopo"),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
