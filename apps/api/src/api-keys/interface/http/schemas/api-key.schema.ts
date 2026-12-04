import { z } from 'zod';

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional().nullable(),
});

export type CreateApiKeyBody = z.infer<typeof createApiKeySchema>;

export const apiKeyIdParamSchema = z.object({
  id: z.string().uuid(),
});
