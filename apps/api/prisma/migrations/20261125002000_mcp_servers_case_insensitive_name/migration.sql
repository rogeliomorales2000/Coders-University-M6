-- Fonte de verdade: .specs/mcp-servers-config.md (seção 7 e RN-01).
-- Garante unicidade de nome independente de caixa.
CREATE UNIQUE INDEX "mcp_servers_name_lower_key" ON "mcp_servers" (lower("name"));
