import type {
  CreateMcpServerInput,
  McpServer,
  McpTestResult,
  UpdateMcpServerInput,
} from "@/features/mcp/api/types";

interface MockMcpServer extends McpServer {
  credentials: unknown;
}

interface SeedDefinition {
  name: string;
  description: string | null;
  transport: McpServer["transport"];
  url: string;
  hasCredentials: boolean;
}

const seedDefinitions: SeedDefinition[] = [
  {
    name: "GitHub",
    description: "Issues, pull requests e repositórios.",
    transport: "STREAMABLE_HTTP",
    url: "https://mcp.github.example.com/mcp",
    hasCredentials: true,
  },
  {
    name: "Notion",
    description: "Busca e leitura de páginas da workspace.",
    transport: "SSE",
    url: "https://mcp.notion.example.com/sse",
    hasCredentials: false,
  },
];

function buildServer(definition: SeedDefinition, index: number): MockMcpServer {
  return {
    id: `0b000000-0000-4000-8000-00000000000${index + 1}`,
    name: definition.name,
    description: definition.description,
    transport: definition.transport,
    url: definition.url,
    hasCredentials: definition.hasCredentials,
    credentials: definition.hasCredentials
      ? { authorizationToken: "seed" }
      : null,
    createdAt: "2026-11-24T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
  };
}

let store: MockMcpServer[] = seedDefinitions.map(buildServer);

export function resetMockMcpStore() {
  store = seedDefinitions.map(buildServer);
}

export function presentMockMcpServer(server: MockMcpServer): McpServer {
  return {
    id: server.id,
    name: server.name,
    description: server.description,
    transport: server.transport,
    url: server.url,
    hasCredentials: server.hasCredentials,
    createdAt: server.createdAt,
    updatedAt: server.updatedAt,
  };
}

export function listMockMcpServers(): McpServer[] {
  return [...store]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(presentMockMcpServer);
}

export function getMockMcpServer(id: string): MockMcpServer | undefined {
  return store.find((server) => server.id === id);
}

export function findMockMcpServerByName(
  name: string,
): MockMcpServer | undefined {
  const normalized = name.trim().toLowerCase();
  return store.find((server) => server.name.toLowerCase() === normalized);
}

export function createMockMcpServer(
  input: CreateMcpServerInput,
): MockMcpServer {
  const created: MockMcpServer = {
    id: `0b000000-0000-4000-8000-00000000000${store.length + 1}`,
    name: input.name,
    description: input.description,
    transport: input.transport,
    url: input.url,
    hasCredentials: Boolean(input.credentials),
    credentials: input.credentials,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.push(created);
  return created;
}

export function updateMockMcpServer(
  id: string,
  input: UpdateMcpServerInput,
): MockMcpServer | undefined {
  const server = getMockMcpServer(id);
  if (!server) return undefined;

  if (input.name !== undefined) server.name = input.name;
  if (input.description !== undefined) server.description = input.description;
  if (input.transport !== undefined) server.transport = input.transport;
  if (input.url !== undefined) server.url = input.url;

  if (input.credentials !== undefined) {
    if (input.credentials === null) {
      server.credentials = null;
      server.hasCredentials = false;
    } else if (input.credentials !== "****") {
      server.credentials = input.credentials;
      server.hasCredentials = true;
    }
  }

  server.updatedAt = new Date().toISOString();
  return server;
}

export function deleteMockMcpServer(id: string): boolean {
  const previousLength = store.length;
  store = store.filter((server) => server.id !== id);
  return store.length < previousLength;
}

export function testMockMcpServer(id: string): McpTestResult | null {
  const server = getMockMcpServer(id);
  if (!server) return null;

  const tools =
    server.name.toLowerCase() === "github"
      ? [
          { name: "list_issues", description: "Lista issues do repositório." },
          { name: "get_pull_request", description: "Lê um pull request." },
        ]
      : [{ name: "search_pages", description: "Busca páginas na workspace." }];

  return {
    serverId: server.id,
    transport: server.transport,
    durationMs: 128,
    tools,
  };
}
