# Plano — Configuração de servidores MCP (cliente)

Spec: [`.specs/mcp-servers-config.md`](../.specs/mcp-servers-config.md)

## Problema

Não existe integração MCP na aplicação. Para conectar qualquer IA/servidor, o operador precisa primeiro cadastrar e validar servidores MCP remotos. Esse fluxo não pode depender de LLM (Ollama Cloud responde `402`).

## Abordagem

Nova slice `mcp` no backend seguindo `interface`/`application`/`domain`/`infrastructure`, com portas para repositório, cifragem e cliente MCP. O adapter do cliente usa `@modelcontextprotocol/client` com transportes `SSE` e `STREAMABLE_HTTP`. Credenciais são cifradas com AES-256-GCM e nunca retornadas pela API. No frontend, nova rota `/mcp` com CRUD e teste, usando os mesmos padrões de `features/agents` (fetch + TanStack Query + Zod + MSW).

## Passos de implementação

1. **Dependências e config**
   - Instalar `@modelcontextprotocol/client` no workspace `api`.
   - Adicionar `MCP_ENCRYPTION_KEY` em `apps/api/.env.example` e validar no bootstrap (fail-fast).
2. **Banco**
   - Adicionar enum `mcp_transport` e modelo `McpServer` ao `prisma/schema.prisma`.
   - Criar migração e` db:migrate`; gerar Prisma Client.
3. **Domínio e application (api)**
   - Entidade `McpServer`, tipos de transporte/credencial, portas `McpServerRepository`, `CredentialCipher`, `McpClient`.
   - Use-cases: criar, listar, obter, atualizar, excluir, testar; erros de domínio.
4. **Infraestrutura (api)**
   - `PrismaMcpServerRepository`, `AesGcmCredentialCipher`, `SdkMcpClient` (initialize + tools/list, timeout 10s).
   - `McpModule` registrando portas e controller.
5. **HTTP (api)**
   - Controller com rotas `GET/POST /mcp-servers`, `GET/PATCH/DELETE /mcp-servers/:id`, `POST /mcp-servers/:id/test`.
   - Schemas Zod e presenter sem credenciais; mapeamento de erros no filtro global.
   - Testes unitários e e2e com cliente fake.
6. **Frontend (web)**
   - Cliente/hooks/types em `features/mcp`, handlers MSW e seed.
   - Rota `/mcp` com lista, formulário, ações e teste exibindo tools; link na navegação.
   - Testes de API/hook e da tela.
7. **Documentação e ADR**
   - Atualizar `ARCHITECTURE.md`, `BUSNIESS.md`, `.env.example`, `INDEX.md`.
   - Criar ADR `0004-mcp-client-config.md`.
8. **QA e relatório**
   - Rodar portões de `QA.md`, corrigir falhas, entregar passos manuais e arquivos alterados.

## Critérios de aceite

Ver `CA-01` a `CA-11` na spec. Resumo operacional: CRUD sem vazar segredo, cifra verificável no banco, teste com `tools/list` (sucesso e falha), fluxo completo na UI, modo mock e portões verdes.

## Decisões e Q&As (feature-concept)

1. Direção: ambos os sentidos; exposição como servidor fica para depois.
2. "Agente": área de config no painel, não agente com LLM.
3. LLM: híbrido — MVP sem LLM, agente configurador opcional depois.
4. Escopo: CRUD + teste de conexão.
5. Transportes: `SSE` e `STREAMABLE_HTTP` remotos; `stdio` fora.
6. Teste: `tools/list` com `name` e `description`.
7. Credenciais: cifrar em repouso e mascarar na saída.
8. Dados: servidores globais, sem vínculo com agente.
9. Defaults aceitos: nome único case-insensitive, timeout 10s, sem persistência de tools, `MCP_ENCRYPTION_KEY` obrigatória, sentinela `****`, rota `/mcp`.

## Riscos

- `@modelcontextprotocol/client` é dependência nova (confirmar API/versão antes de codar).
- SSRF via URL fornecida; validar esquema e redirecionamentos.
- Sem auth no console; proteção é cifragem + mascaramento.
- OAuth de servidores externos fora do MVP.
