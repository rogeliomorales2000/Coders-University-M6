import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // O boot do Nest e a transpilação de alguns schemas podem passar de 5s
    // quando a suíte roda em paralelo com outros processos locais.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
