export type TelemetryState =
  'inactive' | 'idle' | 'running' | 'waiting_approval' | 'error';

export type TelemetryEventType =
  | 'agent.created'
  | 'agent.updated'
  | 'agent.status_changed'
  | 'agent.config_activated'
  | 'agent.deleted'
  | 'chat.started'
  | 'chat.completed'
  | 'chat.failed'
  | 'approval.requested'
  | 'approval.approved'
  | 'approval.denied';

export interface TelemetryEventRecord {
  id: string;
  agentId: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface TelemetryAgentSnapshot {
  id: string;
  name: string;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  activeConfig: {
    model: string | null;
    triggerType: 'MANUAL' | 'CRON';
    cronExpression: string | null;
    timezone: string;
    requireApproval: boolean;
  } | null;
  instructionsPreview: string;
  state: TelemetryState;
  lastEvent: {
    type: string;
    timestamp: string;
    payloadSummary?: string;
  } | null;
  recentEvents: Array<{
    type: string;
    timestamp: string;
    payloadSummary?: string;
  }>;
}

export interface TelemetrySnapshotResult {
  generatedAt: string;
  agents: TelemetryAgentSnapshot[];
}
