import { apiRequest } from "@/lib/api-client";
import type {
  AgentConfig,
  AgentConfigInput,
  AgentDetail,
  AgentListParams,
  AgentSummary,
  CreateAgentInput,
  Paginated,
  UpdateAgentInput,
} from "./types";

function buildQuery(
  params: Record<string, string | number | undefined | null>,
) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, String(value));
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function listAgents(
  params: AgentListParams = {},
  signal?: AbortSignal,
): Promise<Paginated<AgentSummary>> {
  const query = buildQuery({
    page: params.page,
    pageSize: params.pageSize,
    q: params.q,
    status: params.status,
    triggerType: params.triggerType,
  });

  return apiRequest<Paginated<AgentSummary>>(`/agents${query}`, { signal });
}

export function getAgent(
  id: string,
  signal?: AbortSignal,
): Promise<AgentDetail> {
  return apiRequest<AgentDetail>(`/agents/${encodeURIComponent(id)}`, {
    signal,
  });
}

export function createAgent(input: CreateAgentInput): Promise<AgentDetail> {
  return apiRequest<AgentDetail>("/agents", { method: "POST", body: input });
}

export function updateAgent(
  id: string,
  input: UpdateAgentInput,
): Promise<AgentDetail> {
  return apiRequest<AgentDetail>(`/agents/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteAgent(id: string): Promise<void> {
  return apiRequest<void>(`/agents/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function createAgentConfig(
  id: string,
  input: AgentConfigInput,
): Promise<AgentConfig> {
  return apiRequest<AgentConfig>(`/agents/${encodeURIComponent(id)}/configs`, {
    method: "POST",
    body: input,
  });
}

export function listAgentConfigs(
  id: string,
  params: { page?: number; pageSize?: number } = {},
  signal?: AbortSignal,
): Promise<Paginated<AgentConfig>> {
  const query = buildQuery({
    page: params.page,
    pageSize: params.pageSize,
  });

  return apiRequest<Paginated<AgentConfig>>(
    `/agents/${encodeURIComponent(id)}/configs${query}`,
    { signal },
  );
}

export function activateAgentConfig(
  id: string,
  configId: string,
): Promise<AgentConfig> {
  return apiRequest<AgentConfig>(
    `/agents/${encodeURIComponent(id)}/configs/${encodeURIComponent(configId)}/activate`,
    { method: "POST" },
  );
}
