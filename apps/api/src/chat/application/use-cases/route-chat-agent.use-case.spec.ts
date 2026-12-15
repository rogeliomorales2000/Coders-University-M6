import type {
  AgentRecord,
  AgentSummaryRecord,
  PaginatedRecords,
} from '../../../agents/domain/agent.js';
import type { AgentRepository } from '../../../agents/domain/agent.repository.js';
import type {
  AgentClassifierInput,
  AgentClassifierOutput,
  AgentClassifierPort,
} from '../../domain/agent-classifier.js';
import { NoEligibleAgentError } from '../../domain/chat.errors.js';
import { RouteChatAgentUseCase } from './route-chat-agent.use-case.js';

const now = new Date('2026-12-10T12:00:00.000Z');

function makeAgent(
  id: string,
  name: string,
  overrides: Partial<AgentRecord> = {},
): AgentRecord {
  return {
    id,
    name,
    description: `Descrição de ${name}`,
    instructions: `Instruções de ${name}`,
    status: 'ACTIVE',
    activeConfig: {
      id: `config-${id}`,
      agentId: id,
      version: 1,
      isActive: true,
      triggerType: 'MANUAL',
      cronExpression: null,
      timezone: 'UTC',
      model: 'model',
      temperature: 0.2,
      maxTokens: 512,
      requireApproval: false,
      settings: null,
      createdAt: now,
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRepository(agents: AgentRecord[]) {
  const list = vi.fn(
    async (query: {
      page: number;
      pageSize: number;
    }): Promise<PaginatedRecords<AgentSummaryRecord>> => {
      const start = (query.page - 1) * query.pageSize;
      const data = agents.slice(start, start + query.pageSize).map((agent) => {
        const { instructions: _instructions, ...summary } = agent;
        return summary;
      });

      return { data, total: agents.length };
    },
  );
  const findById = vi.fn(
    async (id: string) => agents.find((agent) => agent.id === id) ?? null,
  );

  return {
    repository: { list, findById } as unknown as AgentRepository,
    list,
    findById,
  };
}

function makeClassifier(
  result: AgentClassifierOutput | Error = { agentId: null },
) {
  const calls: AgentClassifierInput[] = [];
  const classify = vi.fn(async (input: AgentClassifierInput) => {
    calls.push(input);
    if (result instanceof Error) throw result;
    return result;
  });

  return {
    classifier: { classify } as AgentClassifierPort,
    classify,
    calls,
  };
}

describe('RouteChatAgentUseCase', () => {
  it('lança NoEligibleAgentError e não chama o classificador sem agentes elegíveis', async () => {
    const { repository } = makeRepository([]);
    const { classifier, classify } = makeClassifier();
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(useCase.execute({ prompt: 'Olá' })).rejects.toBeInstanceOf(
      NoEligibleAgentError,
    );
    expect(classify).not.toHaveBeenCalled();
  });

  it('não chama o modelo quando existe um único agente elegível', async () => {
    const agent = makeAgent('agent-1', 'Triagem');
    const { repository } = makeRepository([agent]);
    const { classifier, classify } = makeClassifier();
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(useCase.execute({ prompt: 'Olá' })).resolves.toEqual({
      agentId: 'agent-1',
      agentName: 'Triagem',
      reason: 'Único agente elegível disponível.',
      selectedBy: 'SINGLE_ELIGIBLE',
    });
    expect(classify).not.toHaveBeenCalled();
  });

  it('aceita o agente devolvido pelo classificador', async () => {
    const triage = makeAgent('agent-1', 'Triagem');
    const sales = makeAgent('agent-2', 'Vendas');
    const { repository } = makeRepository([triage, sales]);
    const { classifier, calls } = makeClassifier({ agentId: 'agent-2' });
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(
      useCase.execute({
        prompt: 'Quero falar sobre vendas',
        currentAgentId: 'agent-1',
        history: [{ role: 'USER', content: 'Mensagem anterior' }],
      }),
    ).resolves.toEqual({
      agentId: 'agent-2',
      agentName: 'Vendas',
      reason: 'Selecionado por classificação automática.',
      selectedBy: 'LLM',
    });
    expect(calls[0]).toMatchObject({
      prompt: 'Quero falar sobre vendas',
      currentAgentId: 'agent-1',
    });
  });

  it('mantém o agente atual quando o classificador devolve um id inelegível', async () => {
    const triage = makeAgent('agent-1', 'Triagem');
    const sales = makeAgent('agent-2', 'Vendas');
    const { repository } = makeRepository([triage, sales]);
    const { classifier } = makeClassifier({ agentId: 'agent-inexistente' });
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(
      useCase.execute({ prompt: 'Olá', currentAgentId: 'agent-2' }),
    ).resolves.toMatchObject({
      agentId: 'agent-2',
      selectedBy: 'CURRENT_AGENT',
    });
  });

  it('usa o agente atual quando o classificador devolve null', async () => {
    const triage = makeAgent('agent-1', 'Triagem');
    const sales = makeAgent('agent-2', 'Vendas');
    const { repository } = makeRepository([triage, sales]);
    const { classifier } = makeClassifier({ agentId: null });
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(
      useCase.execute({ prompt: 'Olá', currentAgentId: 'agent-2' }),
    ).resolves.toMatchObject({
      agentId: 'agent-2',
      selectedBy: 'CURRENT_AGENT',
    });
  });

  it('faz fallback por ordem estável quando o classificador falha', async () => {
    const zeta = makeAgent('agent-2', 'Zeta');
    const alfa = makeAgent('agent-1', 'alfa');
    const { repository } = makeRepository([zeta, alfa]);
    const { classifier } = makeClassifier(new Error('Ollama indisponível'));
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(useCase.execute({ prompt: 'Olá' })).resolves.toMatchObject({
      agentId: 'agent-1',
      agentName: 'alfa',
      selectedBy: 'FALLBACK',
    });
  });

  it('ignora agente atual inelegível e ignora agentes sem configuração ativa', async () => {
    const active = makeAgent('agent-1', 'Ativo');
    const inactive = makeAgent('agent-2', 'Inativo', { status: 'INACTIVE' });
    const withoutConfig = makeAgent('agent-3', 'Sem config', {
      activeConfig: null,
    });
    const { repository } = makeRepository([inactive, withoutConfig, active]);
    const { classifier, calls } = makeClassifier({ agentId: null });
    const useCase = new RouteChatAgentUseCase(repository, classifier);

    await expect(
      useCase.execute({ prompt: 'Olá', currentAgentId: 'agent-2' }),
    ).resolves.toMatchObject({
      agentId: 'agent-1',
      selectedBy: 'SINGLE_ELIGIBLE',
    });
    expect(calls).toHaveLength(0);
  });

  it('limita o histórico às 8 últimas mensagens e trunca conteúdos e instruções', async () => {
    const longInstructions = 'i'.repeat(500);
    const first = makeAgent('agent-1', 'Primeiro', {
      instructions: longInstructions,
    });
    const second = makeAgent('agent-2', 'Segundo');
    const { repository } = makeRepository([first, second]);
    const { classifier, calls } = makeClassifier({ agentId: null });
    const useCase = new RouteChatAgentUseCase(repository, classifier);
    const history = Array.from({ length: 10 }, (_, index) => ({
      role: 'USER' as const,
      content: `${index}-${'x'.repeat(2_000)}`,
    }));

    await useCase.execute({ prompt: 'Olá', history });

    expect(calls[0]?.history).toHaveLength(8);
    expect(calls[0]?.history[0]?.content).toHaveLength(1_500);
    expect(calls[0]?.history[0]?.content.startsWith('2-')).toBe(true);
    expect(calls[0]?.agents[0]?.instructionsSummary).toHaveLength(300);
  });
});
