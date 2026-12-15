import type { TelemetryEventRecord } from './telemetry.js';

export interface AgentTelemetryRepository {
  create(input: {
    agentId: string;
    type: string;
    payload: Record<string, unknown>;
  }): Promise<TelemetryEventRecord>;
  listRecentByAgent(
    agentId: string,
    limit: number,
  ): Promise<TelemetryEventRecord[]>;
  listRecentByAgents(
    agentIds: string[],
    limitPerAgent: number,
  ): Promise<Map<string, TelemetryEventRecord[]>>;
  deleteOlderThan(date: Date): Promise<number>;
}
