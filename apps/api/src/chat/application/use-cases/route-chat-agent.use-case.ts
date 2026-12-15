import { Logger } from '@nestjs/common';
import type { AgentRepository } from '../../../agents/domain/agent.repository.js';
import type { AgentRecord } from '../../../agents/domain/agent.js';
import type {
  AgentClassifierPort,
  ClassifierHistoryMessage,
} from '../../domain/agent-classifier.js';
import { NoEligibleAgentError } from '../../domain/chat.errors.js';

export type RouteChatSelectedBy =
  'LLM' | 'SINGLE_ELIGIBLE' | 'CURRENT_AGENT' | 'FALLBACK';

export interface RouteChatAgentInput {
  prompt: string;
  currentAgentId?: string;
  history?: ClassifierHistoryMessage[];
}

export interface RouteChatAgentOutput {
  agentId: string;
  agentName: string;
  reason: string;
  selectedBy: RouteChatSelectedBy;
}

const HISTORY_LIMIT = 8;
const HISTORY_CONTENT_LIMIT = 1_500;
const INSTRUCTIONS_SUMMARY_LIMIT = 300;
const AGENTS_PAGE_SIZE = 100;

function isAgentEligible(agent: AgentRecord): boolean {
  return agent.status === 'ACTIVE' && agent.activeConfig !== null;
}

function stableSortAgents<T extends { name: string; id: string }>(
  agents: T[],
): T[] {
  return [...agents].sort((a, b) => {
    const nameCmp = a.name.localeCompare(b.name, 'pt-BR', {
      sensitivity: 'base',
    });
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });
}

function truncateHistory(
  history: ClassifierHistoryMessage[] | undefined,
): ClassifierHistoryMessage[] {
  return (history ?? [])
    .slice(-HISTORY_LIMIT)
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, HISTORY_CONTENT_LIMIT),
    }))
    .filter((message) => message.content.length > 0);
}

export class RouteChatAgentUseCase {
  private readonly logger = new Logger(RouteChatAgentUseCase.name);

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agentClassifier: AgentClassifierPort,
  ) {}

  async execute(input: RouteChatAgentInput): Promise<RouteChatAgentOutput> {
    const startedAt = Date.now();
    const prompt = input.prompt.trim();

    if (!prompt) {
      throw new Error('Prompt vazio.');
    }

    const eligible = await this.loadEligibleAgents();

    if (eligible.length === 0) {
      throw new NoEligibleAgentError();
    }

    if (eligible.length === 1) {
      return this.result(
        eligible[0]!,
        'SINGLE_ELIGIBLE',
        'Único agente elegível disponível.',
        startedAt,
      );
    }

    const currentAgent = input.currentAgentId
      ? (eligible.find((agent) => agent.id === input.currentAgentId) ?? null)
      : null;

    let classifierAgentId: string | null = null;

    try {
      const decision = await this.agentClassifier.classify({
        prompt,
        currentAgentId: currentAgent?.id ?? null,
        history: truncateHistory(input.history),
        agents: eligible.map((agent) => ({
          id: agent.id,
          name: agent.name,
          description: agent.description,
          instructionsSummary: agent.instructions
            .trim()
            .slice(0, INSTRUCTIONS_SUMMARY_LIMIT),
        })),
      });

      classifierAgentId = decision.agentId;
    } catch {
      // A indisponibilidade do classificador não impede o chat.
    }

    const chosen = classifierAgentId
      ? eligible.find((agent) => agent.id === classifierAgentId)
      : undefined;

    if (chosen) {
      return this.result(
        chosen,
        'LLM',
        'Selecionado por classificação automática.',
        startedAt,
      );
    }

    if (currentAgent) {
      return this.result(
        currentAgent,
        'CURRENT_AGENT',
        'Mantido o agente atual da conversa.',
        startedAt,
      );
    }

    return this.result(
      eligible[0]!,
      'FALLBACK',
      'Selecionado por fallback (ordem estável).',
      startedAt,
    );
  }

  private async loadEligibleAgents(): Promise<AgentRecord[]> {
    const eligible: AgentRecord[] = [];
    let page = 1;

    while (true) {
      const listed = await this.agentRepository.list({
        status: 'ACTIVE',
        page,
        pageSize: AGENTS_PAGE_SIZE,
      });

      for (const summary of listed.data) {
        if (!summary.activeConfig) continue;

        const full = await this.agentRepository.findById(summary.id);
        if (full && isAgentEligible(full)) {
          eligible.push(full);
        }
      }

      if (listed.data.length === 0 || page * AGENTS_PAGE_SIZE >= listed.total) {
        break;
      }

      page += 1;
    }

    return stableSortAgents(eligible);
  }

  private result(
    agent: AgentRecord,
    selectedBy: RouteChatSelectedBy,
    reason: string,
    startedAt: number,
  ): RouteChatAgentOutput {
    this.logger.debug(
      `Roteamento: strategy=${selectedBy} agentId=${agent.id} duracao=${Date.now() - startedAt}ms`,
    );

    return {
      agentId: agent.id,
      agentName: agent.name,
      reason,
      selectedBy,
    };
  }
}
