# INDEX — Roadmap de specs

Ordem de execução das specs do repositório. Atualize o status ao concluir cada iteração.

| #   | Spec                                               | Tipo    | Depende de      | Status    | Resumo                                                                              |
| --- | -------------------------------------------------- | ------- | --------------- | --------- | ----------------------------------------------------------------------------------- |
| 001 | [`agents-crud.md`](./agents-crud.md)               | CRUD    | —               | rascunho  | CRUD interno de agentes + configurações versionadas em PostgreSQL/Prisma.           |
| 002 | [`web-agents-console.md`](./web-agents-console.md) | feature | 001 (modo real) | concluída | Console web (Agents Studio) em React + Vite, dark e responsivo, com contrato + MSW. |

## Próximas specs previstas (não criadas)

- Execução manual de agentes (endpoint interno + engine/porta de execução).
- Agendamento cron dos agentes (`@nestjs/schedule` ou equivalente).
- Integração com o Mastra.ai (obter versão, API/SDK e estratégia de sincronização).

## Legenda de status

`rascunho` → `em-refino` → `aprovada` → `implementando` → `concluída`.
