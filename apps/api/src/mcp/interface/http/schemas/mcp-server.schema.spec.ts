import {
  createMcpServerSchema,
  updateMcpServerSchema,
} from './mcp-server.schema.js';

describe('schemas de servidores MCP', () => {
  it('aceita um payload válido', () => {
    const result = createMcpServerSchema.safeParse({
      name: 'GitHub',
      description: 'Repositórios',
      transport: 'STREAMABLE_HTTP',
      url: 'https://mcp.example.com/mcp',
      credentials: { authorizationToken: 'secret' },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.credentials).toEqual({
        authorizationToken: 'secret',
        headers: null,
      });
    }
  });

  it('rejeita URL que não é http(s)', () => {
    expect(
      createMcpServerSchema.safeParse({
        name: 'GitHub',
        transport: 'SSE',
        url: 'ftp://mcp.example.com',
      }).success,
    ).toBe(false);
  });

  it('normaliza descrição vazia para null', () => {
    const result = createMcpServerSchema.safeParse({
      name: 'GitHub',
      description: '   ',
      transport: 'SSE',
      url: 'https://mcp.example.com/sse',
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.description).toBeNull();
  });

  it('mantém a credencial com a sentinela ****', () => {
    const result = updateMcpServerSchema.safeParse({ credentials: '****' });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.credentials).toBeUndefined();
  });

  it('exige pelo menos um campo no PATCH', () => {
    expect(updateMcpServerSchema.safeParse({}).success).toBe(false);
  });
});
