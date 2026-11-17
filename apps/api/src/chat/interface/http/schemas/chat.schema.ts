import { z } from 'zod';

export const chatUuidSchema = z.string().uuid('Informe um UUID válido.');

export const createConversationSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(120, 'O título deve ter até 120 caracteres.')
      .nullish()
      .transform((value) => (value && value.length > 0 ? value : null)),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Informe uma mensagem.')
      .max(20_000, 'A mensagem deve ter até 20.000 caracteres.'),
  })
  .strict();

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
