import type { AgentConfigRecord } from '../../agents/domain/agent.js';

export type ChatMessageRole = 'USER' | 'ASSISTANT';
export type ChatMessageStatus = 'COMPLETE' | 'FAILED';

export interface ChatMessageRecord {
  id: string;
  conversationId: string;
  role: ChatMessageRole;
  content: string;
  status: ChatMessageStatus;
  errorMessage: string | null;
  model: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationRecord {
  id: string;
  agentId: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationSummaryRecord extends ConversationRecord {
  lastMessagePreview: string | null;
  messageCount: number;
}

export interface ConversationWithMessages extends ConversationRecord {
  messages: ChatMessageRecord[];
}

export interface CreateAssistantMessageData {
  id: string;
  conversationId: string;
  content: string;
  status: ChatMessageStatus;
  errorMessage: string | null;
  model: string | null;
}

export interface ChatModelInput {
  model: string;
  instructions: string;
  messages: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
  temperature: number | null;
  maxTokens: number | null;
  settings: Record<string, unknown> | null;
  signal: AbortSignal;
  conversationId?: string;
  agentId?: string;
  approvalAgentId?: string;
  requireApproval?: boolean;
  delegationDepth?: number;
  maxDelegationDepth?: number;
}

export const CHAT_MODEL_PORT = Symbol('CHAT_MODEL_PORT');

export interface ChatModelPort {
  listModels(): Promise<string[]>;
  stream(input: ChatModelInput): AsyncIterable<string>;
  streamWithTools?(input: ChatModelInput): AsyncIterable<string>;
}

export type ChatStreamEvent =
  | {
      type: 'start';
      data: {
        conversationId: string;
        userMessageId: string;
        assistantMessageId: string;
        model: string;
      };
    }
  | { type: 'delta'; data: { content: string } }
  | {
      type: 'done';
      data: {
        assistantMessageId: string;
        content: string;
        model: string;
        createdAt: string;
      };
    }
  | {
      type: 'error';
      data: { code: string; message: string };
    };

export interface AgentChatContext {
  instructions: string;
  config: AgentConfigRecord;
}
