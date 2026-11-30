import { Cron } from 'croner';
import { z } from 'zod';

export const SETTINGS_MAX_BYTES = 16 * 1024;

export function isValidCronExpression(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const fields = trimmed.split(/\s+/);
  if (fields.length !== 5 && fields.length !== 6) return false;

  try {
    new Cron(trimmed, { paused: true });
    return true;
  } catch {
    return false;
  }
}

export function isValidTimezone(value: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export function settingsByteLength(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value), 'utf8');
}

const nullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : null));

export const agentConfigSchema = z
  .object({
    triggerType: z.enum(['MANUAL', 'CRON']).default('MANUAL'),
    cronExpression: nullableString(120),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .default('UTC')
      .refine(isValidTimezone, 'Informe um fuso horário IANA válido.'),
    model: nullableString(120),
    temperature: z
      .number()
      .min(0, 'A temperatura deve estar entre 0 e 2.')
      .max(2, 'A temperatura deve estar entre 0 e 2.')
      .nullish()
      .transform((value) => value ?? null),
    maxTokens: z
      .number()
      .int('O máximo de tokens deve ser um inteiro.')
      .min(1, 'O máximo de tokens deve ser pelo menos 1.')
      .max(1_000_000, 'O máximo de tokens deve ser no máximo 1.000.000.')
      .nullish()
      .transform((value) => value ?? null),
    requireApproval: z.boolean().default(false),
    settings: z
      .record(z.string(), z.unknown())
      .refine(
        (value) => settingsByteLength(value) <= SETTINGS_MAX_BYTES,
        'O JSON de configurações deve ter no máximo 16 KB.',
      )
      .nullish()
      .transform((value) => value ?? null),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.triggerType === 'CRON') {
      if (!value.cronExpression) {
        context.addIssue({
          code: 'custom',
          path: ['cronExpression'],
          message: 'Informe a expressão cron para o gatilho CRON.',
        });
      } else if (!isValidCronExpression(value.cronExpression)) {
        context.addIssue({
          code: 'custom',
          path: ['cronExpression'],
          message: 'Expressão cron inválida. Use 5 ou 6 campos.',
        });
      }
    } else if (value.cronExpression !== null) {
      context.addIssue({
        code: 'custom',
        path: ['cronExpression'],
        message: 'Gatilho MANUAL não aceita expressão cron.',
      });
    }
  });

export const createAgentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Informe o nome do agente.')
      .max(120, 'O nome deve ter até 120 caracteres.'),
    description: z
      .string()
      .trim()
      .max(2000, 'A descrição deve ter até 2.000 caracteres.')
      .nullish()
      .transform((value) => (value && value.length > 0 ? value : null)),
    instructions: z
      .string()
      .trim()
      .min(1, 'Informe as instruções do agente.')
      .max(20_000, 'As instruções devem ter até 20.000 caracteres.'),
    status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
    config: agentConfigSchema.optional(),
  })
  .strict();

export const updateAgentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Informe o nome do agente.')
      .max(120, 'O nome deve ter até 120 caracteres.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'A descrição deve ter até 2.000 caracteres.')
      .nullable()
      .transform((value) => (value && value.length > 0 ? value : null))
      .optional(),
    instructions: z
      .string()
      .trim()
      .min(1, 'Informe as instruções do agente.')
      .max(20_000, 'As instruções devem ter até 20.000 caracteres.')
      .optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Informe pelo menos um campo para atualizar.',
  });

export const listAgentsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(200).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    triggerType: z.enum(['MANUAL', 'CRON']).optional(),
  })
  .strict();

export const listConfigsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const createAgentMemorySchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Informe o conteúdo da memória.')
      .max(4000, 'O conteúdo deve ter no máximo 4000 caracteres.'),
    conversationId: z
      .string()
      .uuid('Informe um UUID válido.')
      .nullable()
      .optional(),
    source: z.string().trim().max(60).optional(),
  })
  .strict();

export const listAgentMemoriesQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export const uuidSchema = z.string().uuid('Informe um UUID válido.');

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
export type UpdateAgentInput = z.infer<typeof updateAgentSchema>;
export type ListAgentsInput = z.infer<typeof listAgentsSchema>;
export type ListConfigsInput = z.infer<typeof listConfigsSchema>;
export type AgentConfigInput = z.infer<typeof agentConfigSchema>;
export type CreateAgentMemoryInput = z.infer<typeof createAgentMemorySchema>;
export type ListAgentMemoriesQuery = z.infer<
  typeof listAgentMemoriesQuerySchema
>;
