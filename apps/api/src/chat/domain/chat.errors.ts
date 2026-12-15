export class ConversationNotFoundError extends Error {
  constructor(message = 'Conversa não encontrada.') {
    super(message);
    this.name = 'ConversationNotFoundError';
  }
}

export class ConversationBusyError extends Error {
  constructor(
    message = 'Já existe uma resposta em andamento nesta conversa. Aguarde a conclusão.',
  ) {
    super(message);
    this.name = 'ConversationBusyError';
  }
}

export class AgentInactiveError extends Error {
  constructor(message = 'O agente está pausado e não pode conversar.') {
    super(message);
    this.name = 'AgentInactiveError';
  }
}

export class AgentWithoutActiveConfigError extends Error {
  constructor(
    message = 'O agente não possui uma configuração ativa para iniciar a conversa.',
  ) {
    super(message);
    this.name = 'AgentWithoutActiveConfigError';
  }
}

export class ChatModelUnavailableError extends Error {
  constructor(
    message = 'Nenhum modelo Ollama está disponível. Verifique o serviço e o modelo configurado.',
  ) {
    super(message);
    this.name = 'ChatModelUnavailableError';
  }
}

export class ChatModelError extends Error {
  constructor(message = 'Não foi possível gerar a resposta do agente.') {
    super(message);
    this.name = 'ChatModelError';
  }
}

export class NoEligibleAgentError extends Error {
  constructor(
    message = 'Nenhum agente disponível para atendimento no momento.',
  ) {
    super(message);
    this.name = 'NoEligibleAgentError';
  }
}
