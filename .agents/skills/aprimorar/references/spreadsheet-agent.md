# Agente de Planilhas

## Capacidades

| Capacidade               | OpenAI        | Gemini             | Ollama        |
| ------------------------ | ------------- | ------------------ | ------------- |
| Criação de planilhas     | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Análise de dados         | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Geração de fórmulas      | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Gráficos e visualizações | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |
| Limpeza de dados         | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b` |

## Formatos Suportados

- `.csv` — Comma-Separated Values
- `.xlsx` — Excel Open XML Spreadsheet
- `.xls` — Excel Binary File Format
- `.ods` — OpenDocument Spreadsheet
- `.json` — JavaScript Object Notado (dados tabulares)

## Hook: `useSpreadsheetAgent`

```typescript
interface UseSpreadsheetAgentReturn {
  create: (options: CreateSpreadsheetOptions) => Promise<Blob>;
  analyze: (file: File) => Promise<SpreadsheetAnalysis>;
  edit: (file: File, instructions: string) => Promise<Blob>;
  generateChart: (file: File, config: ChartConfig) => Promise<string>;
  loading: boolean;
  error: string | null;
}

interface CreateSpreadsheetOptions {
  name: string;
  columns: string[];
  data: Record<string, unknown>[];
  format: "csv" | "xlsx" | "ods";
  formulas?: string[];
}

interface SpreadsheetAnalysis {
  summary: string;
  insights: string[];
  statistics: Record<string, number>;
  recommendations: string[];
}

interface ChartConfig {
  type: "bar" | "line" | "pie" | "scatter";
  xAxis: string;
  yAxis: string;
  title?: string;
}
```

## Exemplo de Uso

```typescript
function SpreadsheetComponent() {
  const { create, analyze, edit, loading, error } = useSpreadsheetAgent();

  const handleCreate = async () => {
    const blob = await create({
      name: "Vendas Q4 2024",
      columns: ["Data", "Produto", "Quantidade", "Valor"],
      data: [
        { Data: "2024-10-01", Produto: "A", Quantidade: 10, Valor: 100 },
        { Data: "2024-10-02", Produto: "B", Quantidade: 5, Valor: 200 },
      ],
      format: "xlsx",
    });

    // Download do arquivo
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vendas-q4.xlsx";
    a.click();
  };

  const handleAnalyze = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const analysis = await analyze(file);
    console.log("Resumo:", analysis.summary);
    console.log("Insights:", analysis.insights);
    console.log("Estatísticas:", analysis.statistics);
  };

  const handleEdit = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const blob = await edit(file, "Adicione uma coluna de lucro calculado");
    // Download do arquivo editado
  };

  return (
    <div>
      <button onClick={handleCreate}>Criar Planilha</button>
      <input type="file" accept=".csv,.xlsx,.xls" onChange={handleAnalyze} />
      <input type="file" accept=".csv,.xlsx,.xls" onChange={handleEdit} />
      {loading && <p>Processando...</p>}
      {error && <p className="text-red-500">{error}</p>}
    </div>
  );
}
```

## Implementação do Hook

```typescript
import { useState, useCallback } from "react";
import { executeWithFallback } from "../lib/agents/models";

export function useSpreadsheetAgent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(
    async (options: CreateSpreadsheetOptions): Promise<Blob> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await createSpreadsheetWithOpenAI(options);
          } else if (model === "gemini") {
            return await createSpreadsheetWithGemini(options);
          } else if (model === "ollama") {
            return await createSpreadsheetWithOllama(options);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Spreadsheet creation failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const analyze = useCallback(
    async (file: File): Promise<SpreadsheetAnalysis> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await analyzeSpreadsheetWithOpenAI(file);
          } else if (model === "gemini") {
            return await analyzeSpreadsheetWithGemini(file);
          } else if (model === "ollama") {
            return await analyzeSpreadsheetWithOllama(file);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Spreadsheet analysis failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const edit = useCallback(
    async (file: File, instructions: string): Promise<Blob> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await editSpreadsheetWithOpenAI(file, instructions);
          } else if (model === "gemini") {
            return await editSpreadsheetWithGemini(file, instructions);
          } else if (model === "ollama") {
            return await editSpreadsheetWithOllama(file, instructions);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Spreadsheet edit failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const generateChart = useCallback(
    async (file: File, config: ChartConfig): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await generateChartWithOpenAI(file, config);
          } else if (model === "gemini") {
            return await generateChartWithGemini(file, config);
          } else if (model === "ollama") {
            return await generateChartWithOllama(file, config);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Chart generation failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { create, analyze, edit, generateChart, loading, error };
}
```

## Variáveis de Ambiente

```env
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
OLLAMA_API_KEY=...
OLLAMA_BASE_URL=http://localhost:11434
```
