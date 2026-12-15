export type TelemetryState = "IDLE" | "RUNNING" | "SUCCESS" | "ERROR";

export interface TelemetryAgentSnapshot {
  agentId: string;
  name: string;
  status: string;
  state: TelemetryState;
  lastEventAt: string | null;
}

export interface TelemetrySnapshotResult {
  agents: TelemetryAgentSnapshot[];
  generatedAt: string;
}

export type TelemetryWsMessage =
  | {
      type: "telemetry.event";
      agentId: string;
      stateAfter: TelemetryState;
      timestamp: string;
    }
  | { type: string; [key: string]: unknown };

export type SceneNodeKind = "agent" | "mcp" | "rag";

export interface SceneNode {
  id: string;
  kind: SceneNodeKind;
  label: string;
  subtitle?: string;
  status?: string;
  meta: Record<string, string | number | boolean | null | undefined>;
  position: [number, number, number];
}
