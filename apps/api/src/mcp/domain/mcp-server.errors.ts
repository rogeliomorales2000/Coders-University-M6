export class McpServerNotFoundError extends Error {
  constructor(message = 'Servidor MCP não encontrado.') {
    super(message);
    this.name = 'McpServerNotFoundError';
  }
}

export class McpServerNameConflictError extends Error {
  constructor(message = 'Já existe um servidor MCP com este nome.') {
    super(message);
    this.name = 'McpServerNameConflictError';
  }
}

export class McpConnectionError extends Error {
  constructor(
    message = 'Não foi possível conectar ao servidor MCP. Verifique a URL, o transporte e as credenciais.',
  ) {
    super(message);
    this.name = 'McpConnectionError';
  }
}
