import type {
  AgentConfig,
  AgentDetail,
  AgentListParams,
  AgentStatus,
  AgentSummary,
  Paginated,
  TriggerType,
} from "@/features/agents/api/types";
import type {
  AgentConfigInput,
  CreateAgentInput,
  UpdateAgentInput,
} from "@/features/agents/api/types";

export interface MockAgent extends AgentDetail {
  configs: AgentConfig[];
}

interface SeedConfig {
  version: number;
  isActive: boolean;
  triggerType: TriggerType;
  cronExpression?: string | null;
  timezone?: string;
  model?: string | null;
  temperature?: number | null;
  maxTokens?: number | null;
  settings?: Record<string, unknown> | null;
  createdAt: string;
}

interface SeedAgent {
  name: string;
  description: string | null;
  instructions: string;
  status: AgentStatus;
  createdAt: string;
  updatedAt: string;
  configs: SeedConfig[];
}

function longInstructions(topic: string) {
  const paragraphs = [
    `Você é o ${topic}. Trabalhe com precisão, cite evidências e nunca invente informações.`,
    "Antes de responder, identifique a intenção central do pedido e separe fatos de suposições. Se faltar contexto essencial, faça uma pergunta objetiva em vez de adivinhar.",
    "Responda em português do Brasil, com frases curtas e linguagem profissional. Use listas apenas quando elas realmente ajudarem a leitura.",
    "Quando houver risco, conflito ou ambiguidade, sinalize explicitamente e proponha a próxima ação mais segura. Não exponha dados pessoais, segredos ou conteúdo interno.",
    "Estruture a saída em três partes: resumo em uma frase, análise com os pontos que sustentam a conclusão e recomendação final com o próximo passo.",
    "Mantenha o tom sóbrio e direto. Evite superlativos, emojis e promessas que não possam ser verificadas com os dados disponíveis.",
  ];

  return Array.from({ length: 4 }, () => paragraphs.join("\n\n")).join("\n\n");
}

const seedDefinitions: SeedAgent[] = [
  {
    name: "Triagem de suporte",
    description:
      "Classifica chamados recebidos, identifica urgência e encaminha para o time responsável.",
    instructions: longInstructions("agente de triagem de suporte"),
    status: "ACTIVE",
    createdAt: "2026-11-12T14:30:00.000Z",
    updatedAt: "2026-11-12T16:05:00.000Z",
    configs: [
      {
        version: 1,
        isActive: false,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        model: "gpt-4o-mini",
        temperature: 0.3,
        maxTokens: 1200,
        settings: { tone: "objetivo" },
        createdAt: "2026-11-12T14:30:00.000Z",
      },
      {
        version: 2,
        isActive: false,
        triggerType: "CRON",
        cronExpression: "*/30 * * * *",
        timezone: "America/Sao_Paulo",
        model: "gpt-4o-mini",
        temperature: 0.2,
        maxTokens: 2000,
        settings: { tone: "objetivo", queue: "suporte-n1" },
        createdAt: "2026-11-12T15:10:00.000Z",
      },
      {
        version: 3,
        isActive: true,
        triggerType: "CRON",
        cronExpression: "0 9 * * 1-5",
        timezone: "America/Sao_Paulo",
        model: "gpt-4o",
        temperature: 0.2,
        maxTokens: 2400,
        settings: {
          tone: "objetivo",
          queue: "suporte-n1",
          topP: 0.9,
          escalations: ["financeiro", "juridico"],
        },
        createdAt: "2026-11-12T16:05:00.000Z",
      },
    ],
  },
  {
    name: "Resumidor de reuniões",
    description:
      "Resume transcrições longas em decisões, riscos e próximos passos.",
    instructions: longInstructions("resumidor de reuniões"),
    status: "ACTIVE",
    createdAt: "2026-11-11T10:00:00.000Z",
    updatedAt: "2026-11-11T10:20:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "UTC",
        model: "gpt-4o",
        temperature: 0.1,
        maxTokens: 4000,
        settings: {},
        createdAt: "2026-11-11T10:00:00.000Z",
      },
    ],
  },
  {
    name: "Auditor de contratos",
    description:
      "Aponta cláusulas de risco e inconsistências em contratos de fornecedores.",
    instructions: longInstructions("auditor de contratos"),
    status: "INACTIVE",
    createdAt: "2026-11-09T09:15:00.000Z",
    updatedAt: "2026-11-10T11:40:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        createdAt: "2026-11-09T09:15:00.000Z",
      },
    ],
  },
  {
    name: "Copiloto de vendas",
    description:
      "Sugere respostas e próximos passos para conversas em andamento.",
    instructions: longInstructions("copiloto de vendas"),
    status: "ACTIVE",
    createdAt: "2026-11-08T13:00:00.000Z",
    updatedAt: "2026-11-10T09:30:00.000Z",
    configs: [
      {
        version: 1,
        isActive: false,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        model: "gpt-4.1-mini",
        temperature: 0.8,
        maxTokens: 1000,
        settings: { memory: true },
        createdAt: "2026-11-08T13:00:00.000Z",
      },
      {
        version: 2,
        isActive: true,
        triggerType: "CRON",
        cronExpression: "*/15 * * * *",
        timezone: "America/Sao_Paulo",
        model: "gpt-4.1-mini",
        temperature: 0.7,
        maxTokens: 1200,
        settings: { memory: true, topP: 0.95, followUp: "24h" },
        createdAt: "2026-11-10T09:30:00.000Z",
      },
    ],
  },
  {
    name: "Classificador de leads",
    description: "Atribui temperatura e prioridade a leads recém-cadastrados.",
    instructions: longInstructions("classificador de leads"),
    status: "ACTIVE",
    createdAt: "2026-11-06T08:45:00.000Z",
    updatedAt: "2026-11-06T08:45:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "UTC",
        model: "gpt-4o-mini",
        temperature: 0.3,
        maxTokens: 800,
        settings: { labels: ["quente", "morno", "frio"] },
        createdAt: "2026-11-06T08:45:00.000Z",
      },
    ],
  },
  {
    name: "Onboarding de clientes",
    description:
      "Gera um plano de implantação personalizado para cada novo cliente.",
    instructions: longInstructions("agente de onboarding de clientes"),
    status: "ACTIVE",
    createdAt: "2026-11-04T17:20:00.000Z",
    updatedAt: "2026-11-11T16:10:00.000Z",
    configs: [
      {
        version: 1,
        isActive: false,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        createdAt: "2026-11-04T17:20:00.000Z",
      },
      {
        version: 2,
        isActive: false,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        model: "gpt-4o-mini",
        temperature: 0.4,
        maxTokens: 1800,
        settings: {},
        createdAt: "2026-11-07T12:00:00.000Z",
      },
      {
        version: 3,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        model: "gpt-4.1",
        temperature: 0.4,
        maxTokens: 2200,
        settings: { includeChecklist: true, weekOne: true },
        createdAt: "2026-11-11T16:10:00.000Z",
      },
    ],
  },
  {
    name: "Guardião de compliance",
    description:
      "Revisa comunicações internas em busca de riscos regulatórios.",
    instructions: longInstructions("guardião de compliance"),
    status: "INACTIVE",
    createdAt: "2026-10-30T11:30:00.000Z",
    updatedAt: "2026-11-02T15:45:00.000Z",
    configs: [
      {
        version: 1,
        isActive: false,
        triggerType: "MANUAL",
        timezone: "Europe/Lisbon",
        model: "gpt-4o",
        temperature: 0.1,
        maxTokens: 3000,
        settings: { strict: true },
        createdAt: "2026-10-30T11:30:00.000Z",
      },
      {
        version: 2,
        isActive: true,
        triggerType: "CRON",
        cronExpression: "0 18 * * *",
        timezone: "Europe/Lisbon",
        model: "gpt-4o",
        temperature: 0,
        maxTokens: 3000,
        settings: { strict: true, retentionDays: 30 },
        createdAt: "2026-11-02T15:45:00.000Z",
      },
    ],
  },
  {
    name: "Analista de feedback",
    description: "Agrupa feedbacks de clientes por tema e sentimento.",
    instructions: longInstructions("analista de feedback"),
    status: "ACTIVE",
    createdAt: "2026-10-27T15:00:00.000Z",
    updatedAt: "2026-10-27T15:00:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "CRON",
        cronExpression: "30 8 * * 1",
        timezone: "UTC",
        model: "gpt-4.1",
        temperature: 0.4,
        maxTokens: 2500,
        settings: { sentiment: true, groupBy: "tema" },
        createdAt: "2026-10-27T15:00:00.000Z",
      },
    ],
  },
  {
    name: "Roteador de chamados",
    description: "Encaminha chamados técnicos para a fila correta.",
    instructions: longInstructions("roteador de chamados"),
    status: "ACTIVE",
    createdAt: "2026-10-24T09:10:00.000Z",
    updatedAt: "2026-10-24T09:10:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "UTC",
        model: "gpt-4o-mini",
        temperature: 0.2,
        maxTokens: 1000,
        settings: {},
        createdAt: "2026-10-24T09:10:00.000Z",
      },
    ],
  },
  {
    name: "Arquivista de conhecimento",
    description: "Consolida notas internas em verbetes reutilizáveis.",
    instructions: longInstructions("arquivista de conhecimento"),
    status: "INACTIVE",
    createdAt: "2026-10-20T18:40:00.000Z",
    updatedAt: "2026-10-21T10:00:00.000Z",
    configs: [
      {
        version: 1,
        isActive: true,
        triggerType: "MANUAL",
        timezone: "America/Sao_Paulo",
        model: null,
        temperature: null,
        maxTokens: null,
        settings: {},
        createdAt: "2026-10-20T18:40:00.000Z",
      },
    ],
  },
];

function agentId(index: number) {
  return `0a000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
}

function configId(agentIndex: number, version: number) {
  return `0c000000-0000-4000-8000-${String(agentIndex * 10 + version).padStart(12, "0")}`;
}

function buildAgent(seed: SeedAgent, agentIndex: number): MockAgent {
  const id = agentId(agentIndex);

  const configs: AgentConfig[] = seed.configs.map((config) => ({
    id: configId(agentIndex, config.version),
    agentId: id,
    version: config.version,
    isActive: config.isActive,
    triggerType: config.triggerType,
    cronExpression: config.cronExpression ?? null,
    timezone: config.timezone ?? "UTC",
    model: config.model ?? null,
    temperature: config.temperature ?? null,
    maxTokens: config.maxTokens ?? null,
    requireApproval: false,
    settings: config.settings ?? null,
    createdAt: config.createdAt,
    updatedAt: config.createdAt,
  }));

  return {
    id,
    name: seed.name,
    description: seed.description,
    instructions: seed.instructions,
    status: seed.status,
    activeConfig: configs.find((config) => config.isActive) ?? null,
    createdAt: seed.createdAt,
    updatedAt: seed.updatedAt,
    configs,
  };
}

let store: MockAgent[] = seedDefinitions.map(buildAgent);

export function resetMockStore() {
  store = seedDefinitions.map(buildAgent);
}

function activeConfigOf(agent: MockAgent) {
  return agent.configs.find((config) => config.isActive) ?? null;
}

function toSummary(agent: MockAgent): AgentSummary {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    status: agent.status,
    activeConfig: activeConfigOf(agent),
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt,
  };
}

export function listMockAgents(
  params: AgentListParams = {},
): Paginated<AgentSummary> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const query = params.q?.trim().toLowerCase() ?? "";

  const filtered = store
    .filter((agent) => {
      if (params.status && agent.status !== params.status) return false;

      const activeConfig = activeConfigOf(agent);
      if (
        params.triggerType &&
        activeConfig?.triggerType !== params.triggerType
      ) {
        return false;
      }

      if (!query) return true;

      return (
        agent.name.toLowerCase().includes(query) ||
        (agent.description?.toLowerCase().includes(query) ?? false)
      );
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    data: filtered.slice(start, start + pageSize).map(toSummary),
    meta: {
      page: safePage,
      pageSize,
      total,
      totalPages,
    },
  };
}

export function getMockAgent(id: string) {
  return store.find((agent) => agent.id === id);
}

export function createMockAgent(input: CreateAgentInput): MockAgent {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const config = input.config;

  const newConfig: AgentConfig = {
    id: crypto.randomUUID(),
    agentId: id,
    version: 1,
    isActive: true,
    triggerType: config?.triggerType ?? "MANUAL",
    cronExpression:
      config?.triggerType === "CRON" ? (config.cronExpression ?? null) : null,
    timezone: config?.timezone ?? "UTC",
    model: config?.model ?? null,
    temperature: config?.temperature ?? null,
    maxTokens: config?.maxTokens ?? null,
    requireApproval: config?.requireApproval ?? false,
    settings: config?.settings ?? null,
    createdAt: now,
    updatedAt: now,
  };

  const agent: MockAgent = {
    id,
    name: input.name,
    description: input.description,
    instructions: input.instructions,
    status: input.status ?? "ACTIVE",
    activeConfig: newConfig,
    createdAt: now,
    updatedAt: now,
    configs: [newConfig],
  };

  store = [agent, ...store];
  return agent;
}

export function updateMockAgent(id: string, input: UpdateAgentInput) {
  const agent = getMockAgent(id);
  if (!agent) return undefined;

  if (input.name !== undefined) agent.name = input.name;
  if (input.description !== undefined) agent.description = input.description;
  if (input.instructions !== undefined) {
    agent.instructions = input.instructions;
  }
  if (input.status !== undefined) agent.status = input.status;

  agent.updatedAt = new Date().toISOString();
  agent.activeConfig = activeConfigOf(agent);
  return agent;
}

export function deleteMockAgent(id: string) {
  const before = store.length;
  store = store.filter((agent) => agent.id !== id);
  return store.length < before;
}

export function createMockAgentConfig(
  agentId: string,
  input: AgentConfigInput,
) {
  const agent = getMockAgent(agentId);
  if (!agent) return undefined;

  const now = new Date().toISOString();

  for (const config of agent.configs) {
    config.isActive = false;
  }

  const version =
    agent.configs.reduce((max, config) => Math.max(max, config.version), 0) + 1;

  const newConfig: AgentConfig = {
    id: crypto.randomUUID(),
    agentId,
    version,
    isActive: true,
    triggerType: input.triggerType,
    cronExpression: input.triggerType === "CRON" ? input.cronExpression : null,
    timezone: input.timezone,
    model: input.model,
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    requireApproval: input.requireApproval,
    settings: input.settings,
    createdAt: now,
    updatedAt: now,
  };

  agent.configs.push(newConfig);
  agent.activeConfig = newConfig;
  agent.updatedAt = now;

  return newConfig;
}

export function listMockAgentConfigs(
  agentId: string,
  params: { page?: number; pageSize?: number } = {},
) {
  const agent = getMockAgent(agentId);
  if (!agent) return undefined;

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const sorted = [...agent.configs].sort((a, b) => b.version - a.version);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    data: sorted.slice(start, start + pageSize),
    meta: { page: safePage, pageSize, total, totalPages },
  };
}

export function activateMockAgentConfig(agentId: string, configId: string) {
  const agent = getMockAgent(agentId);
  if (!agent) return undefined;

  const target = agent.configs.find((config) => config.id === configId);
  if (!target) return undefined;

  for (const config of agent.configs) {
    config.isActive = config.id === configId;
  }

  agent.activeConfig = target;
  agent.updatedAt = new Date().toISOString();

  return target;
}

export const mockSeedAgentCount = seedDefinitions.length;
