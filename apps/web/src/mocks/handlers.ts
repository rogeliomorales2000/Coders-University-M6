import { delay, http, HttpResponse } from "msw";
import { Cron } from "croner";
import type {
  AgentConfigInput,
  AgentDetail,
  AgentStatus,
  CreateAgentInput,
  TriggerType,
  UpdateAgentInput,
} from "@/features/agents/api/types";
import {
  activateMockAgentConfig,
  createMockAgent,
  createMockAgentConfig,
  deleteMockAgent,
  getMockAgent,
  listMockAgentConfigs,
  listMockAgents,
  resetMockStore,
  updateMockAgent,
  type MockAgent,
} from "./seed";
import {
  appendMockMessage,
  createMockConversation,
  deleteMockConversation,
  getMockConversation,
  listMockConversations,
  presentMockConversation,
  resetMockChatStore,
} from "./chat-store";
import type {
  CreateMcpServerInput,
  UpdateMcpServerInput,
} from "@/features/mcp/api/types";
import {
  createMockMcpServer,
  deleteMockMcpServer,
  findMockMcpServerByName,
  getMockMcpServer,
  listMockMcpServers,
  presentMockMcpServer,
  resetMockMcpStore,
  testMockMcpServer,
  updateMockMcpServer,
} from "./mcp-store";

const MAX_SETTINGS_BYTES = 16 * 1024;
const isTest = import.meta.env.MODE === "test";

async function simulateLatency() {
  if (isTest) return;
  await delay(160 + Math.random() * 240);
}

function present(agent: MockAgent): AgentDetail {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    instructions: agent.instructions,
    status: agent.status,
    activeConfig: agent.activeConfig,
    createdAt: agent.createdAt,
    updatedAt: agent.updatedAt,
  };
}

function badRequest(messages: string[]) {
  return HttpResponse.json(
    { statusCode: 400, message: messages, error: "Bad Request" },
    { status: 400 },
  );
}

function notFound(message = "Agente não encontrado.") {
  return HttpResponse.json(
    { statusCode: 404, message: [message], error: "Not Found" },
    { status: 404 },
  );
}

function unknownRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function hasOnlyKeys(body: Record<string, unknown>, keys: string[]) {
  return Object.keys(body).every((key) => keys.includes(key));
}

function chatConflict(message: string) {
  return HttpResponse.json(
    { statusCode: 409, message: [message], error: "Conflict" },
    { status: 409 },
  );
}

const MOCK_CHAT_MODEL = "llama3.2";

function mockAssistantReply(content: string) {
  const quoted = content.replace(/\n/g, "\n> ");

  return [
    "Recebi sua mensagem:",
    "",
    `> ${quoted}`,
    "",
    "### Resposta simulada",
    "- O modo mock mantém o histórico e o streaming no navegador.",
    "- No modo real, a resposta vem do Ollama via LangChain.",
    "",
    "**Tudo certo por aqui.** Como posso ajudar no próximo passo?",
  ].join("\n");
}

function chunkText(value: string) {
  return value.match(/\S+\s*/g) ?? [value];
}

async function readBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    return unknownRecord(await request.json());
  } catch {
    return null;
  }
}

function isValidTimezone(value: string) {
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isValidCron(value: string) {
  const fields = value.trim().split(/\s+/);
  if (fields.length !== 5 && fields.length !== 6) return false;
  try {
    new Cron(value.trim(), { paused: true });
    return true;
  } catch {
    return false;
  }
}

function isNameTaken(name: string, ignoreId?: string) {
  return listMockAgents({ page: 1, pageSize: 100 }).data.some(
    (agent) => agent.name === name && agent.id !== ignoreId,
  );
}

interface ParsedAgentFields {
  values: Partial<CreateAgentInput>;
  errors: string[];
  nameConflict: boolean;
}

function conflict(message: string) {
  return HttpResponse.json(
    { statusCode: 409, message: [message], error: "Conflict" },
    { status: 409 },
  );
}

function parseAgentFields(
  body: Record<string, unknown>,
  options: { partial: boolean; ignoreId?: string },
): ParsedAgentFields {
  const errors: string[] = [];
  const values: Partial<CreateAgentInput> = {};
  let nameConflict = false;

  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (!options.partial || has("name")) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      errors.push("name should not be empty");
    } else {
      const name = body.name.trim();
      if (name.length > 120) {
        errors.push("name must be shorter than or equal to 120 characters");
      } else if (isNameTaken(name, options.ignoreId)) {
        nameConflict = true;
        errors.push("Já existe um agente com esse nome.");
      } else {
        values.name = name;
      }
    }
  }

  if (!options.partial || has("description")) {
    const description = body.description;
    if (
      description === undefined ||
      description === null ||
      description === ""
    ) {
      values.description = null;
    } else if (typeof description !== "string") {
      errors.push("description must be a string or null");
    } else if (description.length > 2000) {
      errors.push(
        "description must be shorter than or equal to 2000 characters",
      );
    } else {
      values.description = description;
    }
  }

  if (!options.partial || has("instructions")) {
    if (typeof body.instructions !== "string" || !body.instructions.trim()) {
      errors.push("instructions should not be empty");
    } else if (body.instructions.length > 20_000) {
      errors.push(
        "instructions must be shorter than or equal to 20000 characters",
      );
    } else {
      values.instructions = body.instructions;
    }
  }

  if (has("status")) {
    if (body.status !== "ACTIVE" && body.status !== "INACTIVE") {
      errors.push(
        "status must be one of the following values: ACTIVE, INACTIVE",
      );
    } else {
      values.status = body.status as AgentStatus;
    }
  }

  return { values, errors, nameConflict };
}

interface ParsedConfig {
  values?: AgentConfigInput;
  errors: string[];
}

function parseConfig(value: unknown): ParsedConfig {
  const body = unknownRecord(value);
  if (!body) return { errors: ["config must be an object"] };

  const errors: string[] = [];
  const triggerType = (body.triggerType ?? "MANUAL") as TriggerType;

  if (triggerType !== "MANUAL" && triggerType !== "CRON") {
    errors.push(
      "config.triggerType must be one of the following values: MANUAL, CRON",
    );
  }

  const cronExpression =
    body.cronExpression === undefined || body.cronExpression === null
      ? null
      : typeof body.cronExpression === "string"
        ? body.cronExpression
        : "";

  if (triggerType === "CRON") {
    if (!cronExpression || !isValidCron(cronExpression)) {
      errors.push("config.cronExpression must be a valid cron expression");
    }
  } else if (cronExpression) {
    errors.push(
      "config.cronExpression must be null when triggerType is MANUAL",
    );
  }

  const timezone =
    typeof body.timezone === "string" && body.timezone.trim()
      ? body.timezone.trim()
      : "UTC";

  if (!isValidTimezone(timezone)) {
    errors.push("config.timezone must be a valid IANA timezone");
  }

  let model: string | null = null;
  if (body.model !== undefined && body.model !== null && body.model !== "") {
    if (typeof body.model !== "string" || body.model.length > 120) {
      errors.push(
        "config.model must be shorter than or equal to 120 characters",
      );
    } else {
      model = body.model;
    }
  }

  let temperature: number | null = null;
  if (
    body.temperature !== undefined &&
    body.temperature !== null &&
    body.temperature !== ""
  ) {
    if (
      typeof body.temperature !== "number" ||
      body.temperature < 0 ||
      body.temperature > 2
    ) {
      errors.push("config.temperature must be between 0 and 2");
    } else {
      temperature = body.temperature;
    }
  }

  let maxTokens: number | null = null;
  if (
    body.maxTokens !== undefined &&
    body.maxTokens !== null &&
    body.maxTokens !== ""
  ) {
    if (
      typeof body.maxTokens !== "number" ||
      !Number.isInteger(body.maxTokens) ||
      body.maxTokens < 1 ||
      body.maxTokens > 1_000_000
    ) {
      errors.push("config.maxTokens must be an integer between 1 and 1000000");
    } else {
      maxTokens = body.maxTokens;
    }
  }

  let settings: Record<string, unknown> | null = null;
  if (body.settings !== undefined && body.settings !== null) {
    const record = unknownRecord(body.settings);
    if (!record) {
      errors.push("config.settings must be a JSON object");
    } else if (
      new TextEncoder().encode(JSON.stringify(record)).length >
      MAX_SETTINGS_BYTES
    ) {
      errors.push("config.settings must be at most 16 KB");
    } else {
      settings = record;
    }
  }

  const requireApproval = body.requireApproval === true;

  if (errors.length > 0) return { errors };

  return {
    values: {
      triggerType,
      cronExpression: triggerType === "CRON" ? cronExpression : null,
      timezone,
      model,
      temperature,
      maxTokens,
      requireApproval,
      settings,
    },
    errors: [],
  };
}

function isMcpTransport(value: unknown): value is "SSE" | "STREAMABLE_HTTP" {
  return value === "SSE" || value === "STREAMABLE_HTTP";
}

function parseMcpCredentials(
  value: unknown,
): CreateMcpServerInput["credentials"] | "****" | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (value === "****") return "****";

  const record = unknownRecord(value);
  if (!record) return undefined;

  const token = record.authorizationToken;
  const headersValue = record.headers;
  const headers: Record<string, string> = {};

  if (headersValue !== undefined && headersValue !== null) {
    const rawHeaders = unknownRecord(headersValue);
    if (!rawHeaders) return undefined;

    for (const [key, headerValue] of Object.entries(rawHeaders)) {
      if (typeof headerValue !== "string") return undefined;
      headers[key] = headerValue;
    }
  }

  if (token !== undefined && token !== null && typeof token !== "string") {
    return undefined;
  }

  return {
    authorizationToken: token ?? null,
    headers,
  };
}

interface ParsedMcpFields {
  values: Partial<CreateMcpServerInput> & {
    credentials?: UpdateMcpServerInput["credentials"];
  };
  errors: string[];
  nameConflict: boolean;
}

function parseMcpFields(
  body: Record<string, unknown>,
  options: { partial: boolean; ignoreId?: string },
): ParsedMcpFields {
  const errors: string[] = [];
  const values: ParsedMcpFields["values"] = {};
  let nameConflict = false;
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (!options.partial || has("name")) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      errors.push("name should not be empty");
    } else {
      const name = body.name.trim();
      if (name.length > 120) {
        errors.push("name must be shorter than or equal to 120 characters");
      } else {
        const existing = findMockMcpServerByName(name);
        if (existing && existing.id !== options.ignoreId) {
          nameConflict = true;
          errors.push("Já existe um servidor MCP com esse nome.");
        } else {
          values.name = name;
        }
      }
    }
  }

  if (!options.partial || has("description")) {
    if (
      body.description === undefined ||
      body.description === null ||
      body.description === ""
    ) {
      values.description = null;
    } else if (typeof body.description !== "string") {
      errors.push("description must be a string or null");
    } else if (body.description.length > 2000) {
      errors.push(
        "description must be shorter than or equal to 2000 characters",
      );
    } else {
      values.description = body.description;
    }
  }

  if (!options.partial || has("transport")) {
    if (!isMcpTransport(body.transport)) {
      errors.push(
        "transport must be one of the following values: SSE, STREAMABLE_HTTP",
      );
    } else {
      values.transport = body.transport;
    }
  }

  if (!options.partial || has("url")) {
    if (typeof body.url !== "string" || !body.url.trim()) {
      errors.push("url should not be empty");
    } else {
      try {
        const parsed = new URL(body.url.trim());
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          errors.push("url must be a valid http or https URL");
        } else {
          values.url = parsed.toString();
        }
      } catch {
        errors.push("url must be a valid http or https URL");
      }
    }
  }

  if (has("credentials")) {
    const credentials = parseMcpCredentials(body.credentials);
    if (credentials === undefined) {
      errors.push('credentials must be an object, null or "****"');
    } else {
      values.credentials = credentials;
    }
  }

  return { values, errors, nameConflict };
}

export const handlers = [
  http.get("*/api/agents", async ({ request }) => {
    await simulateLatency();
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const triggerType = url.searchParams.get("triggerType");
    const q = url.searchParams.get("q") ?? undefined;
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "20");

    return HttpResponse.json(
      listMockAgents({
        page: Number.isFinite(page) && page > 0 ? page : 1,
        pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
        q,
        status:
          status === "ACTIVE" || status === "INACTIVE" ? status : undefined,
        triggerType:
          triggerType === "MANUAL" || triggerType === "CRON"
            ? triggerType
            : undefined,
      }),
    );
  }),

  http.post("*/api/agents", async ({ request }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body) {
      return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
    }

    const { values, errors, nameConflict } = parseAgentFields(body, {
      partial: false,
    });

    if (
      Object.prototype.hasOwnProperty.call(body, "config") &&
      body.config !== undefined
    ) {
      const config = parseConfig(body.config);
      errors.push(...config.errors);
      if (config.values) values.config = config.values;
    }

    if (nameConflict) {
      return conflict("Já existe um agente com esse nome.");
    }

    if (errors.length > 0) return badRequest(errors);

    const agent = createMockAgent({
      name: values.name as string,
      description: values.description ?? null,
      instructions: values.instructions as string,
      status: values.status ?? "ACTIVE",
      config: values.config,
    });

    return HttpResponse.json(present(agent), { status: 201 });
  }),

  http.post("*/api/chat/route", async ({ request }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body) {
      return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
    }
    if (!hasOnlyKeys(body, ["prompt", "currentAgentId", "history"])) {
      return badRequest(["O corpo da requisição contém campos desconhecidos."]);
    }
    if (typeof body.prompt !== "string" || !body.prompt.trim()) {
      return badRequest(["Informe uma mensagem."]);
    }
    if (body.prompt.length > 20_000) {
      return badRequest(["A mensagem deve ter até 20.000 caracteres."]);
    }
    if (
      body.currentAgentId !== undefined &&
      typeof body.currentAgentId !== "string"
    ) {
      return badRequest(["O agente atual deve ser um UUID válido."]);
    }
    if (body.history !== undefined) {
      if (!Array.isArray(body.history) || body.history.length > 8) {
        return badRequest(["O histórico deve ter no máximo 8 mensagens."]);
      }

      for (const item of body.history) {
        const message = unknownRecord(item);
        if (
          !message ||
          (message.role !== "USER" && message.role !== "ASSISTANT") ||
          typeof message.content !== "string" ||
          !message.content.trim() ||
          message.content.length > 2_000
        ) {
          return badRequest([
            "Cada mensagem do histórico deve ter papel USER/ASSISTANT e até 2.000 caracteres.",
          ]);
        }
      }
    }

    const eligible = listMockAgents({
      status: "ACTIVE",
      page: 1,
      pageSize: 100,
    })
      .data.filter((agent) => agent.activeConfig)
      .sort((a, b) => {
        const byName = a.name.localeCompare(b.name, "pt-BR", {
          sensitivity: "base",
        });
        return byName !== 0 ? byName : a.id.localeCompare(b.id);
      });

    if (eligible.length === 0) {
      return notFound("Nenhum agente disponível para atendimento no momento.");
    }

    const prompt = body.prompt.toLowerCase();
    const keywordRoutes: Array<{ terms: string[]; agentName: string }> = [
      { terms: ["venda"], agentName: "Copiloto de vendas" },
      { terms: ["reuni"], agentName: "Resumidor de reuniões" },
      { terms: ["feedback"], agentName: "Analista de feedback" },
      { terms: ["lead"], agentName: "Classificador de leads" },
      { terms: ["onboarding"], agentName: "Onboarding de clientes" },
      {
        terms: ["chamado", "triagem", "suporte"],
        agentName: "Triagem de suporte",
      },
    ];
    const keywordRoute = keywordRoutes.find((route) =>
      route.terms.some((term) => prompt.includes(term)),
    );
    const keywordAgent = keywordRoute
      ? eligible.find((agent) => agent.name === keywordRoute.agentName)
      : undefined;
    const currentAgent =
      typeof body.currentAgentId === "string"
        ? eligible.find((agent) => agent.id === body.currentAgentId)
        : undefined;
    const chosen = keywordAgent ?? currentAgent ?? eligible[0]!;
    const selectedBy = keywordAgent
      ? "LLM"
      : currentAgent
        ? "CURRENT_AGENT"
        : "FALLBACK";

    return HttpResponse.json({
      agentId: chosen.id,
      agentName: chosen.name,
      reason: keywordAgent
        ? "Selecionado por classificação automática."
        : currentAgent
          ? "Mantido o agente atual da conversa."
          : "Selecionado por fallback (ordem estável).",
      selectedBy,
    });
  }),

  http.get("*/api/agents/:agentId/conversations", async ({ params }) => {
    await simulateLatency();
    const agent = getMockAgent(String(params.agentId));
    if (!agent) return notFound();

    return HttpResponse.json({ data: listMockConversations(agent.id) });
  }),

  http.post(
    "*/api/agents/:agentId/conversations",
    async ({ request, params }) => {
      await simulateLatency();
      const agent = getMockAgent(String(params.agentId));
      if (!agent) return notFound();

      const body = await readBody(request);
      if (!body) {
        return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
      }
      if (!hasOnlyKeys(body, ["title"])) {
        return badRequest([
          "O corpo da requisição contém campos desconhecidos.",
        ]);
      }

      let title: string | null = null;
      if (body.title !== undefined && body.title !== null) {
        if (typeof body.title !== "string") {
          return badRequest(["O título deve ser um texto."]);
        }
        const trimmed = body.title.trim();
        if (trimmed.length > 120) {
          return badRequest(["O título deve ter até 120 caracteres."]);
        }
        title = trimmed || null;
      }

      const conversation = createMockConversation(agent.id, title);
      return HttpResponse.json(conversation, { status: 201 });
    },
  ),

  http.get(
    "*/api/agents/:agentId/conversations/:conversationId",
    async ({ params }) => {
      await simulateLatency();
      const agent = getMockAgent(String(params.agentId));
      if (!agent) return notFound();

      const conversation = getMockConversation(
        agent.id,
        String(params.conversationId),
      );
      if (!conversation) return notFound("Conversa não encontrada.");

      return HttpResponse.json(presentMockConversation(conversation));
    },
  ),

  http.delete(
    "*/api/agents/:agentId/conversations/:conversationId",
    async ({ params }) => {
      await simulateLatency();
      const agent = getMockAgent(String(params.agentId));
      if (!agent) return notFound();

      const removed = deleteMockConversation(
        agent.id,
        String(params.conversationId),
      );
      if (!removed) return notFound("Conversa não encontrada.");

      return new HttpResponse(null, { status: 204 });
    },
  ),

  http.post(
    "*/api/agents/:agentId/conversations/:conversationId/messages",
    async ({ request, params }) => {
      await simulateLatency();
      const agent = getMockAgent(String(params.agentId));
      if (!agent) return notFound();

      const conversation = getMockConversation(
        agent.id,
        String(params.conversationId),
      );
      if (!conversation) return notFound("Conversa não encontrada.");

      const body = await readBody(request);
      if (!body) {
        return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
      }
      if (!hasOnlyKeys(body, ["content"])) {
        return badRequest([
          "O corpo da requisição contém campos desconhecidos.",
        ]);
      }
      if (typeof body.content !== "string" || !body.content.trim()) {
        return badRequest(["Informe uma mensagem."]);
      }

      const content = body.content.trim();
      if (content.length > 20_000) {
        return badRequest(["A mensagem deve ter até 20.000 caracteres."]);
      }

      if (agent.status !== "ACTIVE") {
        return chatConflict("O agente está pausado e não pode conversar.");
      }

      if (!agent.activeConfig) {
        return chatConflict(
          "O agente não possui configuração ativa para conversar.",
        );
      }

      const userMessage = appendMockMessage(conversation.id, "USER", content);
      if (!userMessage) return notFound("Conversa não encontrada.");

      const assistantMessageId = crypto.randomUUID();
      const reply = mockAssistantReply(content);
      const chunks = chunkText(reply);
      const encoder = new TextEncoder();
      let sent = "";
      let finished = false;
      let cancelled = false;

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: string, data: unknown) => {
            if (cancelled) return;

            try {
              controller.enqueue(
                encoder.encode(
                  `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
                ),
              );
            } catch {
              cancelled = true;
            }
          };

          send("start", {
            conversationId: conversation.id,
            userMessageId: userMessage.id,
            assistantMessageId,
            model: MOCK_CHAT_MODEL,
          });

          for (const chunk of chunks) {
            if (cancelled) return;

            if (!isTest) {
              await delay(18 + Math.random() * 30);
            } else {
              await Promise.resolve();
            }

            if (cancelled) return;

            sent += chunk;
            send("delta", { content: chunk });
          }

          if (cancelled) return;

          const saved = appendMockMessage(conversation.id, "ASSISTANT", sent, {
            id: assistantMessageId,
            model: MOCK_CHAT_MODEL,
          });
          finished = true;

          send("done", {
            assistantMessageId: saved?.id ?? assistantMessageId,
            content: sent,
            model: MOCK_CHAT_MODEL,
            createdAt: saved?.createdAt ?? new Date().toISOString(),
          });

          try {
            controller.close();
          } catch {
            // O cliente pode ter desconectado ao final do stream.
          }
        },
        cancel() {
          cancelled = true;

          if (!finished) {
            appendMockMessage(conversation.id, "ASSISTANT", sent, {
              id: assistantMessageId,
              status: "FAILED",
              errorMessage: "Geração interrompida.",
              model: MOCK_CHAT_MODEL,
            });
            finished = true;
          }
        },
      });

      return new HttpResponse(stream, {
        status: 200,
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive",
          "x-accel-buffering": "no",
        },
      });
    },
  ),

  http.get("*/api/agents/:id/configs", async ({ request, params }) => {
    await simulateLatency();
    const id = String(params.id);
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "20");
    const result = listMockAgentConfigs(id, {
      page: Number.isFinite(page) && page > 0 ? page : 1,
      pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
    });

    if (!result) return notFound();
    return HttpResponse.json(result);
  }),

  http.post("*/api/agents/:id/configs", async ({ request, params }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body) {
      return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
    }

    const config = parseConfig(body);
    if (config.errors.length > 0) return badRequest(config.errors);

    const created = createMockAgentConfig(
      String(params.id),
      config.values as AgentConfigInput,
    );

    if (!created) return notFound();
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post(
    "*/api/agents/:id/configs/:configId/activate",
    async ({ params }) => {
      await simulateLatency();
      const config = activateMockAgentConfig(
        String(params.id),
        String(params.configId),
      );

      if (!config) return notFound("Agente ou configuração não encontrado.");
      return HttpResponse.json(config);
    },
  ),

  http.get("*/api/agents/:id", async ({ params }) => {
    await simulateLatency();
    const agent = getMockAgent(String(params.id));
    if (!agent) return notFound();
    return HttpResponse.json(present(agent));
  }),

  http.patch("*/api/agents/:id", async ({ request, params }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body || Object.keys(body).length === 0) {
      return badRequest(["Informe ao menos um campo para atualizar."]);
    }

    const agent = getMockAgent(String(params.id));
    if (!agent) return notFound();

    const { values, errors, nameConflict } = parseAgentFields(body, {
      partial: true,
      ignoreId: agent.id,
    });

    if (nameConflict) {
      return conflict("Já existe um agente com esse nome.");
    }

    if (errors.length > 0) return badRequest(errors);

    const updated = updateMockAgent(agent.id, values as UpdateAgentInput);
    if (!updated) return notFound();
    return HttpResponse.json(present(updated));
  }),

  http.delete("*/api/agents/:id", async ({ params }) => {
    await simulateLatency();
    const removed = deleteMockAgent(String(params.id));
    if (!removed) return notFound();
    return new HttpResponse(null, { status: 204 });
  }),

  http.get("*/api/mcp-servers", async () => {
    await simulateLatency();
    return HttpResponse.json({ data: listMockMcpServers() });
  }),

  http.post("*/api/mcp-servers", async ({ request }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body) {
      return badRequest(["O corpo da requisição deve ser um objeto JSON."]);
    }

    const { values, errors, nameConflict } = parseMcpFields(body, {
      partial: false,
    });

    if (nameConflict) {
      return conflict("Já existe um servidor MCP com esse nome.");
    }
    if (errors.length > 0) return badRequest(errors);

    const created = createMockMcpServer({
      name: values.name as string,
      description: values.description ?? null,
      transport: values.transport as CreateMcpServerInput["transport"],
      url: values.url as string,
      credentials: (values.credentials ??
        null) as CreateMcpServerInput["credentials"],
    });

    return HttpResponse.json(presentMockMcpServer(created), { status: 201 });
  }),

  http.get("*/api/mcp-servers/:id", async ({ params }) => {
    await simulateLatency();
    const server = getMockMcpServer(String(params.id));
    if (!server) {
      return HttpResponse.json(
        {
          statusCode: 404,
          message: ["Servidor MCP não encontrado."],
          error: "Not Found",
        },
        { status: 404 },
      );
    }

    return HttpResponse.json(presentMockMcpServer(server));
  }),

  http.patch("*/api/mcp-servers/:id", async ({ request, params }) => {
    await simulateLatency();
    const body = await readBody(request);

    if (!body || Object.keys(body).length === 0) {
      return badRequest(["Informe ao menos um campo para atualizar."]);
    }

    const server = getMockMcpServer(String(params.id));
    if (!server) {
      return HttpResponse.json(
        {
          statusCode: 404,
          message: ["Servidor MCP não encontrado."],
          error: "Not Found",
        },
        { status: 404 },
      );
    }

    const { values, errors, nameConflict } = parseMcpFields(body, {
      partial: true,
      ignoreId: server.id,
    });

    if (nameConflict) {
      return conflict("Já existe um servidor MCP com esse nome.");
    }
    if (errors.length > 0) return badRequest(errors);

    const updated = updateMockMcpServer(
      server.id,
      values as UpdateMcpServerInput,
    );
    if (!updated) {
      return HttpResponse.json(
        {
          statusCode: 404,
          message: ["Servidor MCP não encontrado."],
          error: "Not Found",
        },
        { status: 404 },
      );
    }

    return HttpResponse.json(presentMockMcpServer(updated));
  }),

  http.delete("*/api/mcp-servers/:id", async ({ params }) => {
    await simulateLatency();
    if (!deleteMockMcpServer(String(params.id))) {
      return HttpResponse.json(
        {
          statusCode: 404,
          message: ["Servidor MCP não encontrado."],
          error: "Not Found",
        },
        { status: 404 },
      );
    }

    return new HttpResponse(null, { status: 204 });
  }),

  http.post("*/api/mcp-servers/:id/test", async ({ params }) => {
    await simulateLatency();
    const result = testMockMcpServer(String(params.id));
    if (!result) {
      return HttpResponse.json(
        {
          statusCode: 404,
          message: ["Servidor MCP não encontrado."],
          error: "Not Found",
        },
        { status: 404 },
      );
    }

    return HttpResponse.json(result);
  }),

  http.get("*/api/models", async () => {
    await simulateLatency();
    return HttpResponse.json({
      data: ["llama3.2", "llama3.1", "qwen2.5:latest"],
    });
  }),

  http.post("*/api/rag/ingest/text", async ({ request }) => {
    await simulateLatency();
    const body = await readBody(request);
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) {
      return badRequest(["O texto é obrigatório."]);
    }
    return HttpResponse.json(
      {
        documentId: crypto.randomUUID(),
        status: "COMPLETED",
        chunksCount: Math.max(1, Math.ceil(text.length / 500)),
      },
      { status: 201 },
    );
  }),

  http.post("*/api/rag/ingest/files", async () => {
    await simulateLatency();
    return HttpResponse.json({
      results: [
        {
          filename: "exemplo.md",
          status: "COMPLETED",
          chunksCount: 2,
          documentId: crypto.randomUUID(),
        },
      ],
    });
  }),

  http.get("*/api/rag/documents", async () => {
    await simulateLatency();
    return HttpResponse.json({ data: [] });
  }),

  http.get(
    "*/api/conversations/:conversationId/os-command-approvals",
    async () => {
      await simulateLatency();
      return HttpResponse.json({ data: [] });
    },
  ),

  http.get("*/api/conversations/:conversationId/action-approvals", async () => {
    await simulateLatency();
    return HttpResponse.json({ data: [] });
  }),

  http.post(
    "*/api/conversations/:conversationId/action-approvals/:id/approve",
    async () => {
      await simulateLatency();
      return notFound("Solicitação de aprovação não encontrada.");
    },
  ),

  http.post(
    "*/api/conversations/:conversationId/action-approvals/:id/deny",
    async () => {
      await simulateLatency();
      return notFound("Solicitação de aprovação não encontrada.");
    },
  ),

  http.post("*/api/mock/reset", async () => {
    resetMockStore();
    resetMockChatStore();
    resetMockMcpStore();
    return new HttpResponse(null, { status: 204 });
  }),
];
