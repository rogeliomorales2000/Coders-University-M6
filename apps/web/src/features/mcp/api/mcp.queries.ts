import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  callMcpTool,
  createMcpServer,
  deleteMcpServer,
  listMcpServers,
  testMcpServer,
  updateMcpServer,
} from "./mcp.api";
import type {
  CreateMcpServerInput,
  McpServer,
  McpTestResult,
  UpdateMcpServerInput,
} from "./types";

export const mcpKeys = {
  all: ["mcp-servers"] as const,
  lists: () => [...mcpKeys.all, "list"] as const,
  details: () => [...mcpKeys.all, "detail"] as const,
  detail: (id: string) => [...mcpKeys.details(), id] as const,
};

export function useMcpServers() {
  return useQuery({
    queryKey: mcpKeys.lists(),
    queryFn: ({ signal }) => listMcpServers(signal),
  });
}

export function useCreateMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateMcpServerInput) => createMcpServer(input),
    onSuccess: (server) => {
      queryClient.setQueryData(mcpKeys.detail(server.id), server);
      void queryClient.invalidateQueries({ queryKey: mcpKeys.lists() });
    },
  });
}

export function useUpdateMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateMcpServerInput;
    }): Promise<McpServer> => updateMcpServer(id, input),
    onSuccess: (server) => {
      queryClient.setQueryData(mcpKeys.detail(server.id), server);
      void queryClient.invalidateQueries({ queryKey: mcpKeys.lists() });
    },
  });
}

export function useDeleteMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteMcpServer(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: mcpKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: mcpKeys.lists() });
    },
  });
}

export function useTestMcpServer() {
  return useMutation({
    mutationFn: (id: string): Promise<McpTestResult> => testMcpServer(id),
  });
}

export function useCallMcpTool() {
  return useMutation({
    mutationFn: ({
      id,
      toolName,
      arguments: args,
    }: {
      id: string;
      toolName: string;
      arguments?: Record<string, unknown>;
    }) => callMcpTool(id, { toolName, arguments: args }),
  });
}
