import { describe, expect, it } from "vitest";
import {
  createMcpFormDefaults,
  mcpFormSchema,
  parseHeaders,
  toCreateMcpInput,
  toUpdateMcpInput,
} from "./mcp-form-schema";
import type { McpServer } from "../api/types";

const server: McpServer = {
  id: "0b000000-0000-4000-8000-000000000001",
  name: "GitHub",
  description: null,
  transport: "STREAMABLE_HTTP",
  url: "https://mcp.example.com/mcp",
  hasCredentials: true,
  createdAt: "2026-11-24T10:00:00.000Z",
  updatedAt: "2026-11-24T10:00:00.000Z",
};

describe("mcp-form-schema", () => {
  it("aceita dados válidos", () => {
    const result = mcpFormSchema.safeParse({
      ...createMcpFormDefaults(),
      name: "Linear",
      url: "https://mcp.example.com/mcp",
      headersJson: '{"X-Project":"acme"}',
    });

    expect(result.success).toBe(true);
  });

  it("rejeita URL sem http(s)", () => {
    expect(
      mcpFormSchema.safeParse({
        ...createMcpFormDefaults(),
        name: "Linear",
        url: "ftp://mcp.example.com",
      }).success,
    ).toBe(false);
  });

  it("rejeita cabeçalhos com valor numérico", () => {
    expect(
      mcpFormSchema.safeParse({
        ...createMcpFormDefaults(),
        name: "Linear",
        url: "https://mcp.example.com",
        headersJson: '{"X-Count":1}',
      }).success,
    ).toBe(false);
  });

  it("analisa cabeçalhos JSON", () => {
    expect(parseHeaders('{"X-Project":"acme"}')).toEqual({
      "X-Project": "acme",
    });
    expect(parseHeaders("  ")).toBeNull();
    expect(() => parseHeaders("[]")).toThrow();
  });

  it("envia a sentinela para manter credenciais no PATCH", () => {
    const input = toUpdateMcpInput(
      {
        ...createMcpFormDefaults(),
        name: server.name,
        url: server.url,
        authorizationToken: "****",
      },
      server,
    );

    expect(input.credentials).toBe("****");
  });

  it("cria credenciais apenas quando há token ou cabeçalhos", () => {
    const empty = toCreateMcpInput(createMcpFormDefaults());
    expect(empty.credentials).toBeNull();

    const withToken = toCreateMcpInput({
      ...createMcpFormDefaults(),
      name: "Linear",
      url: "https://mcp.example.com",
      authorizationToken: "secret",
    });
    expect(withToken.credentials).toEqual({
      authorizationToken: "secret",
      headers: null,
    });
  });
});
