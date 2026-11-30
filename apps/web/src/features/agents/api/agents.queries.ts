import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
import {
  activateAgentConfig,
  createAgent,
  createAgentConfig,
  deleteAgent,
  getAgent,
  listAgentConfigs,
  listAgents,
  updateAgent,
} from "./agents.api";

export const agentKeys = {
  all: ["agents"] as const,
  lists: () => [...agentKeys.all, "list"] as const,
  list: (params: AgentListParams) => [...agentKeys.lists(), params] as const,
  details: () => [...agentKeys.all, "detail"] as const,
  detail: (id: string) => [...agentKeys.details(), id] as const,
  configs: (id: string) => [...agentKeys.all, "configs", id] as const,
  configList: (id: string, params: { page?: number; pageSize?: number }) =>
    [...agentKeys.configs(id), params] as const,
};

export function useAgents(params: AgentListParams) {
  return useQuery({
    queryKey: agentKeys.list(params),
    queryFn: ({ signal }) => listAgents(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAgent(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: agentKeys.detail(id ?? ""),
    queryFn: ({ signal }) => getAgent(id as string, signal),
    enabled: Boolean(id) && enabled,
  });
}

export function useAgentConfigs(
  id: string | undefined,
  params: { page?: number; pageSize?: number } = {},
) {
  return useQuery({
    queryKey: agentKeys.configList(id ?? "", params),
    queryFn: ({ signal }) => listAgentConfigs(id as string, params, signal),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useCreateAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateAgentInput) => createAgent(input),
    onSuccess: (agent) => {
      queryClient.setQueryData(agentKeys.detail(agent.id), agent);
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export function useUpdateAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateAgentInput;
    }): Promise<AgentDetail> => updateAgent(id, input),
    onSuccess: (agent) => {
      queryClient.setQueryData(agentKeys.detail(agent.id), agent);
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export function useDeleteAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteAgent(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: agentKeys.detail(id) });
      queryClient.removeQueries({ queryKey: agentKeys.configs(id) });
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export function useCreateAgentConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: AgentConfigInput;
    }): Promise<AgentConfig> => createAgentConfig(id, input),
    onSuccess: (_config, { id }) => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: agentKeys.configs(id) });
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export function useActivateAgentConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      configId,
    }: {
      id: string;
      configId: string;
    }): Promise<AgentConfig> => activateAgentConfig(id, configId),
    onSuccess: (_config, { id }) => {
      void queryClient.invalidateQueries({ queryKey: agentKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: agentKeys.configs(id) });
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export interface DuplicateAgentVariables {
  agent: AgentDetail;
  name: string;
}

export function useDuplicateAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ agent, name }: DuplicateAgentVariables) => {
      const config = agent.activeConfig
        ? {
            triggerType: agent.activeConfig.triggerType,
            cronExpression: agent.activeConfig.cronExpression,
            timezone: agent.activeConfig.timezone,
            model: agent.activeConfig.model,
            temperature: agent.activeConfig.temperature,
            maxTokens: agent.activeConfig.maxTokens,
            requireApproval: agent.activeConfig.requireApproval ?? false,
            settings: agent.activeConfig.settings,
          }
        : undefined;

      return createAgent({
        name,
        description: agent.description,
        instructions: agent.instructions,
        status: agent.status,
        config,
      });
    },
    onSuccess: (agent) => {
      queryClient.setQueryData(agentKeys.detail(agent.id), agent);
      void queryClient.invalidateQueries({ queryKey: agentKeys.lists() });
    },
  });
}

export type AgentListResult = Paginated<AgentSummary>;
