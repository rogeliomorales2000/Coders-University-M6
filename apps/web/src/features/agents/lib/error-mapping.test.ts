import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import { apiErrorMessage, mapApiError } from "./error-mapping";

describe("mapApiError", () => {
  it("mapeia conflito de nome para o campo name", () => {
    const error = new ApiError(409, "Já existe um agente com esse nome.", [
      "Já existe um agente com esse nome.",
    ]);

    expect(mapApiError(error)).toEqual({
      fieldErrors: { name: "Já existe um agente com esse nome." },
      formError: null,
    });
  });

  it("mapeia erros de configuração com prefixo", () => {
    const error = new ApiError(400, "Validation failed", [
      "config.temperature must be between 0 and 2",
      "config.timezone must be a valid IANA timezone",
    ]);

    expect(mapApiError(error)).toEqual({
      fieldErrors: {
        "config.temperature": "config.temperature must be between 0 and 2",
        "config.timezone": "config.timezone must be a valid IANA timezone",
      },
      formError: null,
    });
  });

  it("mapeia campos sem prefixo quando solicitado", () => {
    const error = new ApiError(400, "Validation failed", [
      "maxTokens must be an integer",
    ]);

    expect(mapApiError(error, "")).toEqual({
      fieldErrors: { maxTokens: "maxTokens must be an integer" },
      formError: null,
    });
  });

  it("mantém mensagens sem campo como erro de formulário", () => {
    const error = new ApiError(500, "Falha interna", ["Falha interna"]);

    expect(mapApiError(error)).toEqual({
      fieldErrors: {},
      formError: "Falha interna",
    });
  });

  it("usa fallback para erros desconhecidos", () => {
    expect(mapApiError(new Error("boom"))).toEqual({
      fieldErrors: {},
      formError:
        "Não foi possível concluir a solicitação. Tente novamente em instantes.",
    });
  });
});

describe("apiErrorMessage", () => {
  it("junta os detalhes da API", () => {
    const error = new ApiError(400, "Bad Request", ["campo a", "campo b"]);
    expect(apiErrorMessage(error)).toBe("campo a campo b");
  });

  it("usa a mensagem quando não há detalhes", () => {
    expect(apiErrorMessage(new ApiError(404, "Agente não encontrado."))).toBe(
      "Agente não encontrado.",
    );
  });
});
