import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// `process.env` (em vez de `env()`) permite rodar `prisma generate` sem
// DATABASE_URL definida. Comandos que conectam ao banco falham com erro claro.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
