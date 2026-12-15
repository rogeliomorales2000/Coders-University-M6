const {
  chatModelMock,
  createOpenAICompatibleMock,
  generateTextMock,
  outputObjectMock,
} = vi.hoisted(() => {
  const chatModel = vi.fn(() => ({ modelId: 'fake-model' }));
  return {
    chatModelMock: chatModel,
    createOpenAICompatibleMock: vi.fn(() => ({ chatModel })),
    generateTextMock: vi.fn(),
    outputObjectMock: vi.fn((options: unknown) => ({
      type: 'object',
      ...(options as Record<string, unknown>),
    })),
  };
});

vi.mock('ai', () => ({
  generateText: generateTextMock,
  Output: { object: outputObjectMock },
}));

vi.mock('@ai-sdk/openai-compatible', () => ({
  createOpenAICompatible: createOpenAICompatibleMock,
}));

import { AiSdkAgentClassifier } from './ai-sdk-agent-classifier.js';

const input = {
  prompt: 'Preciso de ajuda',
  currentAgentId: null,
  history: [{ role: 'USER' as const, content: 'Mensagem anterior' }],
  agents: [
    {
      id: 'agent-1',
      name: 'Triagem',
      description: 'Classifica chamados',
      instructionsSummary: 'Ajuda com chamados',
    },
  ],
};

describe('AiSdkAgentClassifier', () => {
  beforeEach(() => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama:11434');
    vi.stubEnv('OLLAMA_API_KEY', 'chave');
    vi.stubEnv('CHAT_ROUTE_MODEL', 'route-model');
    vi.stubEnv('CHAT_ROUTE_TIMEOUT_MS', '5000');
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('usa saída estruturada do AI SDK quando o modelo responde', async () => {
    generateTextMock.mockResolvedValueOnce({
      output: { agentId: ' agent-1 ', reason: '  melhor opção  ' },
    });
    const classifier = new AiSdkAgentClassifier();

    await expect(classifier.classify(input)).resolves.toEqual({
      agentId: 'agent-1',
      reason: 'melhor opção',
    });

    expect(createOpenAICompatibleMock).toHaveBeenCalledWith({
      name: 'ollama',
      baseURL: 'http://ollama:11434/v1',
      apiKey: 'chave',
    });
    expect(chatModelMock).toHaveBeenCalledWith('route-model');
    expect(outputObjectMock).toHaveBeenCalledOnce();
    expect(generateTextMock).toHaveBeenCalledOnce();

    const options = generateTextMock.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(options).toMatchObject({
      temperature: 0,
      maxOutputTokens: 200,
      output: expect.objectContaining({ type: 'object' }),
    });
    expect(options.abortSignal).toBeInstanceOf(AbortSignal);
    expect(String(options.prompt)).toContain('Preciso de ajuda');
    expect(String(options.prompt)).toContain('Mensagem anterior');
  });

  it('faz fallback para texto e parser JSON quando a saída estruturada falha', async () => {
    generateTextMock
      .mockRejectedValueOnce(new Error('json schema indisponível'))
      .mockResolvedValueOnce({
        text: 'Claro: {"agentId":"agent-1","reason":"compatível"}',
      });
    const classifier = new AiSdkAgentClassifier();

    await expect(classifier.classify(input)).resolves.toEqual({
      agentId: 'agent-1',
      reason: 'compatível',
    });

    expect(generateTextMock).toHaveBeenCalledTimes(2);
  });

  it('devolve agentId nulo quando o texto de fallback não é JSON válido', async () => {
    generateTextMock
      .mockRejectedValueOnce(new Error('sem structured output'))
      .mockResolvedValueOnce({ text: 'Não sei responder.' });
    const classifier = new AiSdkAgentClassifier();

    await expect(classifier.classify(input)).resolves.toEqual({
      agentId: null,
    });
  });

  it('normaliza base URL que já termina em /v1 e aplica padrões', async () => {
    vi.stubEnv('OLLAMA_BASE_URL', 'http://ollama:11434/v1/');
    vi.stubEnv('OLLAMA_API_KEY', '');
    vi.stubEnv('CHAT_ROUTE_MODEL', '');
    vi.stubEnv('OLLAMA_MODEL', 'modelo-padrão');
    vi.stubEnv('CHAT_ROUTE_TIMEOUT_MS', 'invalido');
    generateTextMock.mockResolvedValueOnce({ output: { agentId: null } });
    const classifier = new AiSdkAgentClassifier();

    await classifier.classify(input);

    expect(createOpenAICompatibleMock).toHaveBeenCalledWith({
      name: 'ollama',
      baseURL: 'http://ollama:11434/v1',
      apiKey: 'ollama',
    });
    expect(chatModelMock).toHaveBeenCalledWith('modelo-padrão');
  });
});
