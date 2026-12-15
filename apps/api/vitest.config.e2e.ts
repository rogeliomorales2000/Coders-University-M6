import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      PRISMA_TRANSACTION_MAX_WAIT_MS: '30000',
      PRISMA_TRANSACTION_TIMEOUT_MS: '30000',
      MCP_ENCRYPTION_KEY: 'K+ysbcLrCDNMZZef1h13Nsl5CmCdOtCVuAXcJSzcnuY=',
    },
  },
});
