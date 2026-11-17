export class AgentNotFoundError extends Error {
  constructor(message = 'Agente não encontrado.') {
    super(message);
    this.name = 'AgentNotFoundError';
  }
}

export class AgentNameConflictError extends Error {
  constructor(message = 'Já existe um agente com este nome.') {
    super(message);
    this.name = 'AgentNameConflictError';
  }
}

export class AgentConfigNotFoundError extends Error {
  constructor(message = 'Configuração não encontrada para este agente.') {
    super(message);
    this.name = 'AgentConfigNotFoundError';
  }
}

export class AgentConfigVersionConflictError extends Error {
  constructor(
    message = 'Não foi possível criar a configuração por conflito de versão. Tente novamente.',
  ) {
    super(message);
    this.name = 'AgentConfigVersionConflictError';
  }
}
