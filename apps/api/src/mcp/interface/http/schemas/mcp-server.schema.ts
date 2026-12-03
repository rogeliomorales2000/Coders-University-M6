import { z } from 'zod';

const nullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : null));

const httpUrlSchema = z
  .url('Informe uma URL válida.')
  .max(2048, 'A URL deve ter até 2.048 caracteres.')
  .refine(
    (value) => ['http:', 'https:'].includes(new URL(value).protocol),
    'Use uma URL http(s) válida.',
  );

const credentialsFieldsSchema = z
  .object({
    authorizationToken: z
      .union([z.literal('****'), z.string().trim().min(1).max(4096)])
      .nullish()
      .transform((value) => value ?? null),
    headers: z
      .record(z.string().trim().min(1), z.string().max(4096))
      .nullish()
      .transform((value) =>
        value && Object.keys(value).length > 0 ? value : null,
      ),
  })
  .strict();

const credentialsSchema = credentialsFieldsSchema.transform((value) =>
  value.authorizationToken || value.headers ? value : null,
);

export const createMcpServerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Informe o nome do servidor MCP.')
      .max(120, 'O nome deve ter até 120 caracteres.'),
    description: nullableString(500),
    transport: z.enum(['SSE', 'STREAMABLE_HTTP'], {
      error: 'Informe um transporte válido: SSE ou STREAMABLE_HTTP.',
    }),
    url: httpUrlSchema,
    credentials: credentialsSchema
      .nullish()
      .transform((value) => value ?? null),
  })
  .strict();

export const updateMcpServerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Informe o nome do servidor MCP.')
      .max(120, 'O nome deve ter até 120 caracteres.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'A descrição deve ter até 500 caracteres.')
      .nullable()
      .transform((value) => (value && value.length > 0 ? value : null))
      .optional(),
    transport: z
      .enum(['SSE', 'STREAMABLE_HTTP'], {
        error: 'Informe um transporte válido: SSE ou STREAMABLE_HTTP.',
      })
      .optional(),
    url: httpUrlSchema.optional(),
    credentials: z
      .union([
        z.literal('****').transform(() => undefined),
        z.null().transform(() => null),
        credentialsSchema,
      ])
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Informe pelo menos um campo para atualizar.',
  });

export const mcpServerIdSchema = z.string().uuid('Informe um UUID válido.');

export const callMcpToolSchema = z
  .object({
    toolName: z.string().trim().min(1, 'Informe o nome da tool.').max(200),
    arguments: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type CreateMcpServerInput = z.infer<typeof createMcpServerSchema>;
export type UpdateMcpServerInput = z.infer<typeof updateMcpServerSchema>;
export type CallMcpToolInput = z.infer<typeof callMcpToolSchema>;
