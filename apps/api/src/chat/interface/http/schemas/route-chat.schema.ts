import { z } from 'zod';

const historyMessageSchema = z
  .object({
    role: z.enum(['USER', 'ASSISTANT']),
    content: z
      .string()
      .trim()
      .min(1, 'A mensagem do histórico não pode estar vazia.')
      .max(2_000, 'Cada mensagem do histórico deve ter até 2.000 caracteres.'),
  })
  .strict();

export const routeChatSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .min(1, 'Informe uma mensagem.')
      .max(20_000, 'A mensagem deve ter até 20.000 caracteres.'),
    currentAgentId: z
      .string()
      .uuid('O agente atual deve ser um UUID válido.')
      .optional(),
    history: z
      .array(historyMessageSchema)
      .max(8, 'O histórico deve ter no máximo 8 mensagens.')
      .optional(),
  })
  .strict();

export type RouteChatInput = z.infer<typeof routeChatSchema>;
