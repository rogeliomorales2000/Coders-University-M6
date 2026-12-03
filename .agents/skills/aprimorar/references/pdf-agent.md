# Agente de PDF

## Capacidades

| Capacidade            | OpenAI        | Gemini             | Ollama        |
| --------------------- | ------------- | ------------------ | ------------- |
| Extração de texto     | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Extração de tabelas   | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Análise de documentos | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Geração de resumos    | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Extração de metadados | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |

## Formatos Suportados

- `.pdf` — Portable Document Format

## Hook: `usePdfAgent`

```typescript
interface UsePdfAgentReturn {
  extractText: (file: File) => Promise<string>;
  extractTables: (file: File) => Promise<TableData[]>;
  analyze: (file: File, prompt?: string) => Promise<string>;
  summarize: (file: File, maxLength?: number) => Promise<string>;
  extractMetadata: (file: File) => Promise<PdfMetadata>;
  loading: boolean;
  error: string | null;
}

interface TableData {
  headers: string[];
  rows: string[][];
  page: number;
}

interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  creationDate: string;
  pageCount: number;
}
```

## Exemplo de Uso

```typescript
function PdfAnalysisComponent() {
  const { extractText, extractTables, analyze, summarize, loading, error } = usePdfAgent();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Extrair texto
    const text = await extractText(file);
    console.log("Texto:", text);

    // Extrair tabelas
    const tables = await extractTables(file);
    console.log("Tabelas:", tables);

    // Analisar documento
    const analysis = await analyze(file, "Qual o tema principal deste documento?");
    console.log("Análise:", analysis);

    // Gerar resumo
    const summary = await summarize(file, 500);
    console.log("Resumo:", summary);
  };

  return (
    <div>
      <input type="file" accept=".pdf" onChange={handleFileChange} />
      {loading && <p>Processando PDF...</p>}
      {error && <p className="text-red-500">{error}</p>}
    </div>
  );
}
```

## Implementação do Hook

```typescript
import { useState, useCallback } from "react";
import { executeWithFallback } from "../lib/agents/models";

export function usePdfAgent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extractText = useCallback(async (file: File): Promise<string> => {
    setLoading(true);
    setError(null);

    try {
      const result = await executeWithFallback(async (model) => {
        if (model === "openai") {
          return await extractTextWithOpenAI(file);
        } else if (model === "gemini") {
          return await extractTextWithGemini(file);
        } else if (model === "ollama") {
          return await extractTextWithOllama(file);
        }
        throw new Error(`Model ${model} not supported`);
      });
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Text extraction failed");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const extractTables = useCallback(
    async (file: File): Promise<TableData[]> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await extractTablesWithOpenAI(file);
          } else if (model === "gemini") {
            return await extractTablesWithGemini(file);
          } else if (model === "ollama") {
            return await extractTablesWithOllama(file);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Table extraction failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const analyze = useCallback(
    async (file: File, prompt?: string): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await analyzePdfWithOpenAI(file, prompt);
          } else if (model === "gemini") {
            return await analyzePdfWithGemini(file, prompt);
          } else if (model === "ollama") {
            return await analyzePdfWithOllama(file, prompt);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : "PDF analysis failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const summarize = useCallback(
    async (file: File, maxLength = 1000): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await summarizePdfWithOpenAI(file, maxLength);
          } else if (model === "gemini") {
            return await summarizePdfWithGemini(file, maxLength);
          } else if (model === "ollama") {
            return await summarizePdfWithOllama(file, maxLength);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "PDF summarization failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const extractMetadata = useCallback(
    async (file: File): Promise<PdfMetadata> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await extractMetadataWithOpenAI(file);
          } else if (model === "gemini") {
            return await extractMetadataWithGemini(file);
          } else if (model === "ollama") {
            return await extractMetadataWithOllama(file);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Metadata extraction failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return {
    extractText,
    extractTables,
    analyze,
    summarize,
    extractMetadata,
    loading,
    error,
  };
}
```

## Variáveis de Ambiente

```env
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
OLLAMA_API_KEY=...
OLLAMA_BASE_URL=http://localhost:11434
```
