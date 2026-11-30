import {
  createAgentSchema,
  isValidCronExpression,
  isValidTimezone,
  listAgentsSchema,
  updateAgentSchema,
} from './agent.schema.js';

describe('agent schema', () => {
  it('aplica defaults de agente e configuração', () => {
    const parsed = createAgentSchema.parse({
      name: 'Agente',
      instructions: 'Instruções',
      config: {},
    });

    expect(parsed.status).toBe('ACTIVE');
    expect(parsed.config).toEqual({
      triggerType: 'MANUAL',
      cronExpression: null,
      timezone: 'UTC',
      model: null,
      temperature: null,
      maxTokens: null,
      requireApproval: false,
      settings: null,
    });
  });

  it('aceita exigir aprovação antes de executar ações', () => {
    const parsed = createAgentSchema.parse({
      name: 'Agente',
      instructions: 'Instruções',
      config: { requireApproval: true },
    });

    expect(parsed.config?.requireApproval).toBe(true);
  });

  it('normaliza descrição vazia para null', () => {
    const parsed = createAgentSchema.parse({
      name: 'Agente',
      description: '   ',
      instructions: 'Instruções',
    });

    expect(parsed.description).toBeNull();
  });

  it('aceita CRON válido com timezone IANA', () => {
    const parsed = createAgentSchema.parse({
      name: 'Agente',
      instructions: 'Instruções',
      config: {
        triggerType: 'CRON',
        cronExpression: '0 9 * * 1-5',
        timezone: 'America/Sao_Paulo',
      },
    });

    expect(parsed.config).toMatchObject({
      triggerType: 'CRON',
      cronExpression: '0 9 * * 1-5',
      timezone: 'America/Sao_Paulo',
    });
  });

  it.each([
    [{ triggerType: 'CRON' }, 'cron ausente'],
    [{ triggerType: 'CRON', cronExpression: 'inválido' }, 'cron inválido'],
    [
      { triggerType: 'MANUAL', cronExpression: '* * * * *' },
      'cron em gatilho manual',
    ],
    [{ timezone: 'Mars/Olympus' }, 'timezone inválido'],
    [{ temperature: 2.1 }, 'temperatura acima do limite'],
    [{ temperature: -0.1 }, 'temperatura abaixo do limite'],
    [{ maxTokens: 0 }, 'maxTokens abaixo do limite'],
    [{ maxTokens: 1.5 }, 'maxTokens fracionário'],
    [
      { settings: { payload: 'x'.repeat(17 * 1024) } },
      'settings acima de 16KB',
    ],
  ])('rejeita configuração inválida: %s', (config, _label) => {
    expect(() =>
      createAgentSchema.parse({
        name: 'Agente',
        instructions: 'Instruções',
        config,
      }),
    ).toThrow();
  });

  it('rejeita campos desconhecidos e campos obrigatórios vazios', () => {
    expect(() =>
      createAgentSchema.parse({
        name: '',
        instructions: 'Instruções',
      }),
    ).toThrow();

    expect(() =>
      createAgentSchema.parse({
        name: 'Agente',
        instructions: '',
      }),
    ).toThrow();

    expect(() =>
      createAgentSchema.parse({
        name: 'Agente',
        instructions: 'Instruções',
        extra: true,
      }),
    ).toThrow();
  });

  it('exige pelo menos um campo no update', () => {
    expect(() => updateAgentSchema.parse({})).toThrow();

    const parsed = updateAgentSchema.parse({ description: '' });
    expect(parsed.description).toBeNull();
  });

  it('faz coerção de paginação da listagem', () => {
    const parsed = listAgentsSchema.parse({ page: '2', pageSize: '50' });
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(50);
  });

  it('valida cron e timezone', () => {
    expect(isValidCronExpression('*/5 * * * *')).toBe(true);
    expect(isValidCronExpression('0 9 * * 1-5')).toBe(true);
    expect(isValidCronExpression('inválido')).toBe(false);
    expect(isValidCronExpression('* * * *')).toBe(false);

    expect(isValidTimezone('UTC')).toBe(true);
    expect(isValidTimezone('America/Sao_Paulo')).toBe(true);
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
  });
});
