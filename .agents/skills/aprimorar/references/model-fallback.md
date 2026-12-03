# Fallback entre Modelos

## Visão Geral

O sistema de fallback garante que as tarefas sejam concluídas mesmo que um modelo falhe. A ordem padrão é:

1. **OpenAI** — melhor qualidade geral
2. **Gemini** — fallback se OpenAI falhar
3. **Ollama** — último recurso, modelo local

## Implementação

```typescript
// lib/agents/models.ts

export type ModelProvider = "openai" | "gemini" | "ollama";

export interface ModelConfig {
  name: string;
  provider: ModelProvider;
  apiKey: string;
  baseUrl?: string;
}

export const MODEL_CONFIGS: Record<ModelProvider, ModelConfig> = {
  openai: {
    name: "gpt-4o-mini",
    provider: "openai",
    apiKey: process.env.OPENAI_API_KEY || "",
  },
  gemini: {
    name: "gemini-2.0-flash",
    provider: "gemini",
    apiKey: process.env.GEMINI_API_KEY || "",
  },
  ollama: {
    name: "gpt-oss:20b",
    provider: "ollama",
    apiKey: process.env.OLLAMA_API_KEY || "",
    baseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
  },
};

export async function executeWithFallback<T>(
  task: (model: ModelProvider) => Promise<T>,
  models: ModelProvider[] = ["openai", "gemini", "ollama"],
): Promise<T> {
  const errors: Error[] = [];

  for (const model of models) {
    try {
      console.log(`Trying model: ${model}`);
      const result = await task(model);
      console.log(`Success with model: ${model}`);
      return result;
    } catch (error) {
      console.warn(`Model ${model} failed:`, error);
      errors.push(error instanceof Error ? error : new Error(String(error)));
      continue;
    }
  }

  throw new AggregateError(errors, "All models failed");
}

// Implementações específicas por modelo

export async function analyzeWithOpenAI(
  text: string,
  prompt: string,
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${MODEL_CONFIGS.openai.apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL_CONFIGS.openai.name,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: text },
      ],
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function analyzeWithGemini(
  text: string,
  prompt: string,
): Promise<string> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_CONFIGS.gemini.name}:generateContent?key=${MODEL_CONFIGS.gemini.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${prompt}\n\n${text}` }] }],
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

export async function analyzeWithOllama(
  text: string,
  prompt: string,
): Promise<string> {
  const response = await fetch(`${MODEL_CONFIGS.ollama.baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL_CONFIGS.ollama.name,
      prompt: `${prompt}\n\n${text}`,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.status}`);
  }

  const data = await response.json();
  return data.response;
}
```

## Exemplo de Uso

```typescript
import { executeWithFallback } from "../lib/agents/models";

async function analyzeText(text: string): Promise<string> {
  return executeWithFallback(
    async (model) => {
      switch (model) {
        case "openai":
          return await analyzeWithOpenAI(text, "Analyze this text");
        case "gemini":
          return await analyzeWithGemini(text, "Analyze this text");
        case "ollama":
          return await analyzeWithOllama(text, "Analyze this text");
      }
    },
    ["openai", "gemini", "ollama"], // Ordem de fallback
  );
}
```

## Tratamento de Erros

```typescript
async function safeExecute<T>(
  task: () => Promise<T>,
  fallbackValue: T,
): Promise<T> {
  try {
    return await task();
  } catch (error) {
    console.error("Task failed:", error);
    return fallbackValue;
  }
}

// Uso
const result = await safeExecute(
  () => analyzeText(text),
  "Análise não disponível no momento",
);
```

## Monitoramento

```typescript
interface ModelMetrics {
  provider: ModelProvider;
  successCount: number;
  failureCount: number;
  averageLatency: number;
}

const metrics: ModelMetrics[] = [];

export function trackMetric(
  provider: ModelProvider,
  success: boolean,
  latency: number,
) {
  // Implementação de métricas
  // Pode ser integrado com OpenTelemetry ou Langfuse
}
```
