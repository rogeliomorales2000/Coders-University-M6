# ADR 0004 — Configuração de servidores MCP remotos no console

- **Status:** aceito
- **Data:** 2026-11-25
- **Spec:** [`.specs/mcp-servers-config.md`](../.specs/mcp-servers-config.md)

## Contexto

O produto precisa permitir conectar "qualquer IA" por meio do protocolo MCP. O primeiro passo é o lado **cliente**: cadastrar servidores remotos no painel e testar a conexão, listando as ferramentas expostas (`tools/list`). Não existia registro de integrações MCP nem forma de validar uma URL ou credencial antes de ligar o servidor a um agente.

Também era necessário evitar vazamento de segredos: tokens e headers customizados precisam ficar cifrados em repouso e mascarados em qualquer resposta da API.

## Decisão

1. Usar o pacote **`@modelcontextprotocol/client` v2** (`Client`, `StreamableHTTPClientTransport`, `SSEClientTransport`, `client.connect()`, `client.listTools()`). O pacote v1 (`@modelcontextprotocol/sdk`) foi descartado porque a API de cliente é diferente.
2. Suportar no MVP apenas os transportes remotos **`SSE`** e **`STREAMABLE_HTTP`**. O transporte `stdio` fica fora de escopo por exigir processo local.
3. Modelar `mcp_servers` no PostgreSQL com `id`, `name`, `description`, `transport` (enum `McpTransport`), `url`, `credentials_ciphertext` (`bytea`), `created_at` e `updated_at`. O nome tem índice único case-insensitive (`mcp_servers_name_lower_key`).
4. Cifrar credenciais com **AES-256-GCM**. O blob gravado é `nonce(12) || tag(16) || ciphertext`. A chave vem de `MCP_ENCRYPTION_KEY` (base64 de 32 bytes) e é obrigatória: a API falha cedo se ela não estiver definida.
5. Nunca devolver `credentials` na API: o presenter expõe apenas `hasCredentials`. Em `PATCH`, a sentinela `"****"` preserva a credencial atual e `credentials: null` a remove.
6. Contrato HTTP: `GET/POST /mcp-servers`, `GET/PATCH/DELETE /mcp-servers/:id` e `POST /mcp-servers/:id/test`. O teste responde `{ serverId, transport, durationMs, tools: [{ name, description }] }`.
7. O teste de conexão tem timeout de **10 s**. Falhas retornam **502** com `McpConnectionError` e mensagem genérica, sem expor URL, token ou o erro original do transporte.
8. As ferramentas descobertas **não são persistidas**: o teste é somente leitura e não grava estado do servidor.
9. Os servidores são **globais** nesta entrega, sem vínculo com agentes e sem exposição da API como servidor MCP.
10. No console web, a feature `mcp` segue o padrão das demais: API + hooks TanStack Query + Zod/react-hook-form, tela `/mcp`, link na sidebar e handlers/store MSW para desenvolvimento e testes.

## Consequências

- **Positivas:** o time consegue validar integrações MCP antes de ligá-las a agentes; segredos não aparecem em listagens, mensagens de erro ou respostas de teste; o adapter `McpClientPort` mantém os use-cases isolados do SDK.
- **Negativas:** trocar a chave de cifragem invalida as credenciais já gravadas; cada teste abre uma nova conexão remota; não há cache das ferramentas descobertas.
- **Riscos:** servidores instáveis podem tornar o teste lento (mitigado pelo timeout de 10 s); transportes atrás de proxy exigem configuração de rede adequada.
- **Mitigação:** mensagens de erro genéricas, documentação de `MCP_ENCRYPTION_KEY` em `.env.example` e evolução futura para vínculo agente-servidor e exposição da API como servidor MCP.

## Alternativas consideradas

- **`@modelcontextprotocol/sdk` v1:** API de cliente incompatível com o contrato escolhido.
- **Armazenar credenciais em texto:** mais simples, mas inaceitável para tokens em repouso.
- **Persistir ferramentas descobertas:** facilitaria cache, mas criaria estado obsoleto e exigiria sincronização; ficou fora do MVP.
- **stdio:** permitiria servidores locais, mas exigiria execução de processos no backend; fora do escopo remoto desta entrega.

## Referências

- [`.specs/mcp-servers-config.md`](../.specs/mcp-servers-config.md) — spec canônica do MVP.
- [`.plans/mcp-servers-config-plan.md`](../.plans/mcp-servers-config-plan.md) — plano aprovado.
- [`apps/api/src/mcp`](../apps/api/src/mcp) — slice backend (domínio, aplicação, infra e HTTP).
- [`apps/web/src/features/mcp`](../apps/web/src/features/mcp) e [`apps/web/src/routes/mcp-list-page.tsx`](../apps/web/src/routes/mcp-list-page.tsx) — console.
- [`.docs/ARCHITECTURE.md`](../.docs/ARCHITECTURE.md) — estado implementado.
