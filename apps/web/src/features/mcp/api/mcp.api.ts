import { apiRequest } from "@/lib/api-client";
import type {
  CreateMcpServerInput,
  McpServer,
  McpServerList,
  McpTestResult,
  UpdateMcpServerInput,
} from "./types";

export function listMcpServers(signal?: AbortSignal): Promise<McpServerList> {
  return apiRequest<McpServerList>("/mcp-servers", { signal });
}

export function getMcpServer(
  id: string,
  signal?: AbortSignal,
): Promise<McpServer> {
  return apiRequest<McpServer>(`/mcp-servers/${encodeURIComponent(id)}`, {
    signal,
  });
}

export function createMcpServer(
  input: CreateMcpServerInput,
): Promise<McpServer> {
  return apiRequest<McpServer>("/mcp-servers", {
    method: "POST",
    body: input,
  });
}

export function updateMcpServer(
  id: string,
  input: UpdateMcpServerInput,
): Promise<McpServer> {
  return apiRequest<McpServer>(`/mcp-servers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteMcpServer(id: string): Promise<void> {
  return apiRequest<void>(`/mcp-servers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function testMcpServer(id: string): Promise<McpTestResult> {
  return apiRequest<McpTestResult>(
    `/mcp-servers/${encodeURIComponent(id)}/test`,
    { method: "POST" },
  );
}

export function callMcpTool(
  id: string,
  body: { toolName: string; arguments?: Record<string, unknown> },
): Promise<{ data: unknown }> {
  return apiRequest<{ data: unknown }>(
    `/mcp-servers/${encodeURIComponent(id)}/call-tool`,
    { method: "POST", body },
  );
}
