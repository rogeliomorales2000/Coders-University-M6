import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAgents } from "@/features/agents/api/agents.queries";
import { useMcpServers } from "@/features/mcp/api/mcp.queries";
import { listRagDocuments } from "@/features/rag/api/rag-api";
import type { RagDocumentSummary } from "@/features/rag/api/types";
import type { SceneNode, TelemetryState } from "../api/types";
import { useTelemetrySocket } from "./use-telemetry-socket";

function placeOnRing(
  count: number,
  radius: number,
  y: number,
  phase = 0,
): Array<[number, number, number]> {
  if (count <= 0) return [];
  return Array.from({ length: count }, (_, i) => {
    const angle = phase + (i / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
}

export interface EcosystemSceneData {
  nodes: SceneNode[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  refetchAll: () => void;
  telemetryConnected: boolean;
  counts: { agents: number; mcps: number; rags: number };
}

export function useEcosystemScene(enabled: boolean): EcosystemSceneData {
  const agentsQuery = useAgents({ page: 1, pageSize: 100 });
  const mcpQuery = useMcpServers();
  const ragQuery = useQuery({
    queryKey: ["rag", "documents", "scene"],
    queryFn: () => listRagDocuments(100),
    enabled,
  });

  const [liveAgentState, setLiveAgentState] = useState<
    Record<string, TelemetryState>
  >({});

  const onTelemetryEvent = useCallback(
    (agentId: string, stateAfter: TelemetryState) => {
      setLiveAgentState((prev) => ({ ...prev, [agentId]: stateAfter }));
    },
    [],
  );

  const { connected: telemetryConnected } = useTelemetrySocket(
    onTelemetryEvent,
    enabled,
  );

  const nodes = useMemo<SceneNode[]>(() => {
    const agents = agentsQuery.data?.data ?? [];
    const mcps = mcpQuery.data?.data ?? [];
    const rags = (ragQuery.data?.data ?? []) as RagDocumentSummary[];

    const agentPositions = placeOnRing(agents.length, 5.5, 0.8, 0);
    const mcpPositions = placeOnRing(mcps.length, 4.2, -1.4, Math.PI / 6);
    const ragPositions = placeOnRing(rags.length, 7.2, -0.2, Math.PI / 3);

    const agentNodes: SceneNode[] = agents.map((a, i) => ({
      id: a.id,
      kind: "agent",
      label: a.name,
      subtitle: a.description ?? undefined,
      status: liveAgentState[a.id] ?? a.status,
      meta: {
        status: a.status,
        triggerType: a.activeConfig?.triggerType ?? null,
        model: a.activeConfig?.model ?? null,
        updatedAt: a.updatedAt,
      },
      position: agentPositions[i] ?? [0, 0.8, 0],
    }));

    const mcpNodes: SceneNode[] = mcps.map((m, i) => ({
      id: m.id,
      kind: "mcp",
      label: m.name,
      subtitle: m.description ?? undefined,
      status: m.transport,
      meta: {
        transport: m.transport,
        url: m.url,
        hasCredentials: m.hasCredentials,
      },
      position: mcpPositions[i] ?? [0, -1.4, 0],
    }));

    const ragNodes: SceneNode[] = rags.map((d, i) => ({
      id: d.id,
      kind: "rag",
      label: d.title ?? d.filename ?? "Documento",
      subtitle: d.sourceType,
      status: d.status,
      meta: {
        sourceType: d.sourceType,
        status: d.status,
        chunksCount: d.chunksCount,
        filename: d.filename,
      },
      position: ragPositions[i] ?? [0, -0.2, 0],
    }));

    return [...agentNodes, ...mcpNodes, ...ragNodes];
  }, [agentsQuery.data, mcpQuery.data, ragQuery.data, liveAgentState]);

  const isLoading =
    agentsQuery.isLoading || mcpQuery.isLoading || ragQuery.isLoading;
  const isError = agentsQuery.isError || mcpQuery.isError || ragQuery.isError;
  const errorMessage =
    (agentsQuery.error as Error | null)?.message ??
    (mcpQuery.error as Error | null)?.message ??
    (ragQuery.error as Error | null)?.message ??
    null;

  const refetchAll = () => {
    void agentsQuery.refetch();
    void mcpQuery.refetch();
    void ragQuery.refetch();
  };

  return {
    nodes,
    isLoading,
    isError,
    errorMessage,
    refetchAll,
    telemetryConnected,
    counts: {
      agents: agentsQuery.data?.data.length ?? 0,
      mcps: mcpQuery.data?.data.length ?? 0,
      rags: (ragQuery.data?.data ?? []).length,
    },
  };
}
