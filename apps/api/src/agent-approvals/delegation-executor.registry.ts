import { Injectable } from '@nestjs/common';
import type { DelegationPayload } from './domain/agent-action-approval.js';

export interface DelegationExecutionResult {
  agentId: string;
  agentName: string;
  response: string;
}

export type DelegationExecutor = (
  payload: DelegationPayload,
) => Promise<DelegationExecutionResult>;

/**
 * Registro usado para evitar dependência circular entre ChatModule (que roda
 * o modelo) e AgentApprovalsModule (que executa a aprovação).
 */
@Injectable()
export class DelegationExecutorRegistry {
  private executor: DelegationExecutor | null = null;

  register(executor: DelegationExecutor) {
    this.executor = executor;
  }

  async execute(
    payload: DelegationPayload,
  ): Promise<DelegationExecutionResult> {
    if (!this.executor) {
      throw new Error('Delegation executor not registered');
    }

    return this.executor(payload);
  }
}
