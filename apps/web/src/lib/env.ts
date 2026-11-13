const rawMode = import.meta.env.VITE_API_MODE;

export type ApiMode = "mock" | "real";

export const apiMode: ApiMode =
  rawMode === "mock" || rawMode === "real"
    ? rawMode
    : import.meta.env.DEV
      ? "mock"
      : "real";

export const isMockMode = apiMode === "mock";

export const apiBaseUrl = (import.meta.env.VITE_API_URL ?? "/api").replace(
  /\/$/,
  "",
);

export const appName = "Agents Studio";
