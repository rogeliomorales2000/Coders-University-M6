export type ClassifierMessageRole = 'USER' | 'ASSISTANT';

export interface ClassifierHistoryMessage {
  role: ClassifierMessageRole;
  content: string;
}

export interface ClassifierAgentSummary {
  id: string;
  name: string;
  description: string | null;
  instructionsSummary: string;
}

export interface AgentClassifierInput {
  prompt: string;
  agents: ClassifierAgentSummary[];
  currentAgentId?: string | null;
  history: ClassifierHistoryMessage[];
}

export interface AgentClassifierOutput {
  agentId: string | null;
  reason?: string;
}

export const AGENT_CLASSIFIER_PORT = Symbol('AGENT_CLASSIFIER_PORT');

export interface AgentClassifierPort {
  classify(input: AgentClassifierInput): Promise<AgentClassifierOutput>;
}
