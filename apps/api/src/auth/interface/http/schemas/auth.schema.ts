import { z } from 'zod';

export const registerSchema = z
  .object({
    email: z.string().trim().email('Informe um e-mail válido.').max(255),
    password: z
      .string()
      .min(8, 'A senha deve ter pelo menos 8 caracteres.')
      .max(128),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Informe um e-mail válido.').max(255),
    password: z.string().min(1, 'Informe a senha.').max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
