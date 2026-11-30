import { z } from 'zod';

export const ingestTextSchema = z
  .object({
    text: z
      .string()
      .min(1, 'O texto é obrigatório.')
      .max(500_000, 'Texto muito longo.'),
    title: z.string().max(200).optional().nullable(),
  })
  .strict();

export const listRagDocumentsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type IngestTextInput = z.infer<typeof ingestTextSchema>;
export type ListRagDocumentsQuery = z.infer<typeof listRagDocumentsQuerySchema>;
