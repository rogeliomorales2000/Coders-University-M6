import { describe, expect, it } from "vitest";
import {
  agentCreateFormSchema,
  agentConfigFormSchema,
  configToFormValues,
  createEmptyConfigFormValues,
  isValidCronExpression,
  parseSettings,
  toAgentConfigInput,
  type AgentConfigFormValues,
} from "./agent-config-form-schema";

function configValues(
  overrides: Partial<AgentConfigFormValues> = {},
): AgentConfigFormValues {
  return { ...createEmptyConfigFormValues(), ...overrides };
}

describe("isValidCronExpression", () => {
  it("aceita expressões de 5 e 6 campos", () => {
    expect(isValidCronExpression("0 9 * * 1-5")).toBe(true);
    expect(isValidCronExpression("0 0 9 * * 1-5")).toBe(true);
  });

  it("rejeita expressões vazias, com 4 campos ou inválidas", () => {
    expect(isValidCronExpression("")).toBe(false);
    expect(isValidCronExpression("* * * *")).toBe(false);
    expect(isValidCronExpression("não é cron")).toBe(false);
  });
});

describe("parseSettings", () => {
  it("trata vazio como null", () => {
    expect(parseSettings("")).toEqual({ ok: true, value: null });
    expect(parseSettings("   ")).toEqual({ ok: true, value: null });
  });

  it("aceita objeto JSON", () => {
    expect(parseSettings('{"topP":0.9}')).toEqual({
      ok: true,
      value: { topP: 0.9 },
    });
  });

  it("rejeita JSON inválido, array e escalar", () => {
    expect(parseSettings("{").ok).toBe(false);
    expect(parseSettings("[]").ok).toBe(false);
    expect(parseSettings('"texto"').ok).toBe(false);
    expect(parseSettings("12").ok).toBe(false);
    expect(parseSettings("null").ok).toBe(false);
  });

  it("rejeita conteúdo acima de 16 KB", () => {
    const oversized = JSON.stringify({ value: "a".repeat(17 * 1024) });
    expect(parseSettings(oversized)).toMatchObject({
      ok: false,
      message: "O JSON de configurações deve ter no máximo 16 KB.",
    });
  });
});

describe("agentConfigFormSchema", () => {
  it("aceita configuração manual padrão", () => {
    expect(agentConfigFormSchema.safeParse(configValues()).success).toBe(true);
  });

  it("exige cron válida quando o gatilho é CRON", () => {
    const missing = agentConfigFormSchema.safeParse(
      configValues({ triggerType: "CRON", cronExpression: "" }),
    );
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.issues[0]?.message).toContain("Informe a expressão");
    }

    const invalid = agentConfigFormSchema.safeParse(
      configValues({ triggerType: "CRON", cronExpression: "x y z" }),
    );
    expect(invalid.success).toBe(false);
  });

  it("proíbe cron quando o gatilho é MANUAL", () => {
    const result = agentConfigFormSchema.safeParse(
      configValues({ triggerType: "MANUAL", cronExpression: "0 9 * * *" }),
    );
    expect(result.success).toBe(false);
  });

  it("valida fuso IANA", () => {
    expect(
      agentConfigFormSchema.safeParse(
        configValues({ timezone: "America/Sao_Paulo" }),
      ).success,
    ).toBe(true);
    expect(
      agentConfigFormSchema.safeParse(
        configValues({ timezone: "Marte/Olympus" }),
      ).success,
    ).toBe(false);
  });

  it("limita temperatura a 0–2", () => {
    expect(
      agentConfigFormSchema.safeParse(configValues({ temperature: "0,7" }))
        .success,
    ).toBe(true);
    expect(
      agentConfigFormSchema.safeParse(configValues({ temperature: "2,1" }))
        .success,
    ).toBe(false);
    expect(
      agentConfigFormSchema.safeParse(configValues({ temperature: "-0,1" }))
        .success,
    ).toBe(false);
    expect(
      agentConfigFormSchema.safeParse(configValues({ temperature: "abc" }))
        .success,
    ).toBe(false);
  });

  it("limita maxTokens a inteiro entre 1 e 1.000.000", () => {
    expect(
      agentConfigFormSchema.safeParse(configValues({ maxTokens: "2000" }))
        .success,
    ).toBe(true);
    expect(
      agentConfigFormSchema.safeParse(configValues({ maxTokens: "1,5" }))
        .success,
    ).toBe(false);
    expect(
      agentConfigFormSchema.safeParse(configValues({ maxTokens: "0" })).success,
    ).toBe(false);
    expect(
      agentConfigFormSchema.safeParse(configValues({ maxTokens: "1000001" }))
        .success,
    ).toBe(false);
  });

  it("valida settings como objeto JSON", () => {
    expect(
      agentConfigFormSchema.safeParse(configValues({ settings: '{"a":1}' }))
        .success,
    ).toBe(true);
    expect(
      agentConfigFormSchema.safeParse(configValues({ settings: "[]" })).success,
    ).toBe(false);
  });
});

describe("toAgentConfigInput", () => {
  it("usa o modelo padrão e converte os demais campos vazios em null", () => {
    expect(toAgentConfigInput(configValues())).toEqual({
      triggerType: "MANUAL",
      cronExpression: null,
      timezone: "UTC",
      model: null,
      temperature: null,
      maxTokens: null,
      requireApproval: false,
      settings: {},
    });
  });

  it("envia model null quando o campo é esvaziado explicitamente", () => {
    expect(toAgentConfigInput(configValues({ model: "" }))).toMatchObject({
      model: null,
    });
  });

  it("preserva cron e converte números com vírgula", () => {
    expect(
      toAgentConfigInput(
        configValues({
          triggerType: "CRON",
          cronExpression: " 0 9 * * 1-5 ",
          timezone: "America/Sao_Paulo",
          model: " gpt-4o ",
          temperature: "0,2",
          maxTokens: "1200",
          settings: '{"topP":0.9}',
        }),
      ),
    ).toEqual({
      triggerType: "CRON",
      cronExpression: "0 9 * * 1-5",
      timezone: "America/Sao_Paulo",
      model: "gpt-4o",
      temperature: 0.2,
      maxTokens: 1200,
      requireApproval: false,
      settings: { topP: 0.9 },
    });
  });

  it("ignora cron quando o gatilho é manual", () => {
    expect(
      toAgentConfigInput(
        configValues({ triggerType: "MANUAL", cronExpression: "0 9 * * *" }),
      ).cronExpression,
    ).toBeNull();
  });
});

describe("approval mode", () => {
  it("inicia com aprovação desativada", () => {
    expect(createEmptyConfigFormValues().requireApproval).toBe(false);
  });

  it("mapeia o valor persistido para o formulário", () => {
    expect(
      configToFormValues({
        triggerType: "MANUAL",
        cronExpression: null,
        timezone: "UTC",
        model: "llama3.2",
        temperature: null,
        maxTokens: null,
        requireApproval: true,
        settings: null,
      }).requireApproval,
    ).toBe(true);
  });

  it("trata configurações antigas sem o campo como desativado", () => {
    expect(
      configToFormValues({
        triggerType: "MANUAL",
        cronExpression: null,
        timezone: "UTC",
        model: null,
        temperature: null,
        maxTokens: null,
        settings: null,
      }).requireApproval,
    ).toBe(false);
  });

  it("serializa o toggle no payload da config", () => {
    expect(
      toAgentConfigInput(configValues({ requireApproval: true }))
        .requireApproval,
    ).toBe(true);
  });
});

describe("agentCreateFormSchema", () => {
  const base = {
    name: "Agente de teste",
    description: "",
    instructions: "Responda de forma objetiva.",
    status: "ACTIVE" as const,
    configEnabled: false,
    config: createEmptyConfigFormValues(),
  };

  it("exige nome e instruções não vazios", () => {
    expect(agentCreateFormSchema.safeParse(base).success).toBe(true);

    const withoutName = agentCreateFormSchema.safeParse({
      ...base,
      name: "   ",
    });
    expect(withoutName.success).toBe(false);

    const withoutInstructions = agentCreateFormSchema.safeParse({
      ...base,
      instructions: "",
    });
    expect(withoutInstructions.success).toBe(false);
  });

  it("limita nome, descrição e instruções", () => {
    expect(
      agentCreateFormSchema.safeParse({ ...base, name: "a".repeat(121) })
        .success,
    ).toBe(false);
    expect(
      agentCreateFormSchema.safeParse({
        ...base,
        description: "a".repeat(2001),
      }).success,
    ).toBe(false);
    expect(
      agentCreateFormSchema.safeParse({
        ...base,
        instructions: "a".repeat(20_001),
      }).success,
    ).toBe(false);
  });
});
