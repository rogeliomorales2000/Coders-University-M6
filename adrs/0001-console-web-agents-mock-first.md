# ADR 0001 — Console web de agentes com contrato mock-first

- **Status:** aceito
- **Data:** 2026-11-12
- **Spec:** [`.specs/web-agents-console.md`](../.specs/web-agents-console.md)

## Contexto

O produto precisa de uma interface para criar e operar agentes customizados, mas o backend `apps/api` ainda é apenas um "Hello World" e o CRUD de agentes está apenas especificado (`.specs/agents-crud.md`). Bloquear o frontend até a API existir atrasaria a validação de fluxos, da linguagem visual e do contrato REST.

## Decisão

1. Implementar o console como SPA **React 19 + Vite 8** em `apps/web`, sem autenticação nesta fase.
2. Codificar o contrato REST da spec 001 em **tipos + cliente `fetch` + TanStack Query**, tratando o NestJS como fonte de verdade.
3. Usar **MSW 3** (browser e Node) com seed em memória e regras fiéis ao contrato — paginação, filtros, `404`, `409`, validações e versionamento — para permitir desenvolvimento e testes sem backend.
4. Selecionar o backend por ambiente: `VITE_API_MODE=mock|real` (default `mock` em dev, `real` em produção) e `VITE_API_URL=/api`, com proxy de dev para `localhost:8080`.
5. Manter a configuração **versionada e imutável** na UI: editar dados cadastrais usa `PATCH`; qualquer mudança de configuração cria uma nova versão ativada; versões anteriores podem ser reativadas.

## Consequências

- **Positivas:** o console é entregue e testável agora; a UI e os testes exercitam o contrato antes da API; a troca para `real` é uma variável de ambiente; o mock serve como especificação executável.
- **Negativas:** há duplicação controlada do contrato (mock vs. backend); o modo real só será validado quando a API de agentes existir; o mock precisa evoluir junto com a spec 001.
- **Mitigação:** handlers MSW concentrados em `apps/web/src/mocks`, testes de contrato do cliente e registro explícito do modo real como pendência na documentação.

## Alternativas consideradas

- **Esperar a API real:** maior segurança de integração, porém bloqueia toda a entrega e a validação de UX.
- **Dados estáticos em componentes:** mais simples, mas não exercita estados de rede, erros, paginação e mutações.
- **Backend fake separado:** mais fiel ao HTTP, mas adiciona um serviço e complexidade operacional sem ganho nesta fase.

## Referências

- [`apps/web/src/mocks`](../apps/web/src/mocks) — seed e handlers MSW.
- [`apps/web/src/lib/api-client.ts`](../apps/web/src/lib/api-client.ts) — cliente HTTP e normalização de erros.
- [`.docs/ARCHITECTURE.md`](../.docs/ARCHITECTURE.md) — Implementado vs. Alvo.
