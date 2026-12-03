# Orquestrador de Agentes

## Visão Geral

O orquestrador é o componente central que decide qual agente especializado deve ser usado baseado na tarefa solicitada. Ele gerencia o fallback entre modelos e coordena a execução.

## Fluxo de Decisão

```
Usuário solicita tarefa
        │
        ▼
┌───────────────────┐
│  Identificar tipo  │
│  de arquivo/tarefa │
└─────────┬─────────┘
          │
    ┌─────┴─────┬─────────────┬─────────────┬─────────────┐
    │           │             │             │             │
    ▼           ▼             ▼             ▼             ▼
┌────────┐ ┌────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
│ Áudio  │ │ Vídeo  │  │  Imagem  │  │Planilha │  │   PDF    │
└───┬────┘ └───┬────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘
    │          │            │             │             │
    └──────────┴────────────┴─────────────┴─────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │  Fallback de    │
                    │    Modelos      │
                    │ OpenAI→Gemini→  │
                    │    Ollama       │
                    └─────────────────┘
```

## Implementação

```typescript
// lib/agents/orchestrator.ts

import { useAudioAgent } from "../../hooks/useAudioAgent";
import { useVideoAgent } from "../../hooks/useVideoAgent";
import { useImageAgent } from "../../hooks/useImageAgent";
import { useSpreadsheetAgent } from "../../hooks/useSpreadsheetAgent";
import { usePdfAgent } from "../../hooks/usePdfAgent";

export type AgentType = "audio" | "video" | "image" | "spreadsheet" | "pdf";

export interface AgentTask {
  type: AgentType;
  file: File;
  prompt?: string;
  options?: Record<string, unknown>;
}

export interface AgentResult {
  success: boolean;
  data: unknown;
  model: string;
  error?: string;
}

export function useOrchestrator() {
  const audioAgent = useAudioAgent();
  const videoAgent = useVideoAgent();
  const imageAgent = useImageAgent();
  const spreadsheetAgent = useSpreadsheetAgent();
  const pdfAgent = usePdfAgent();

  const executeTask = async (task: AgentTask): Promise<AgentResult> => {
    const { type, file, prompt, options } = task;

    try {
      switch (type) {
        case "audio":
          return await executeAudioTask(audioAgent, file, prompt, options);
        case "video":
          return await executeVideoTask(videoAgent, file, prompt, options);
        case "image":
          return await executeImageTask(imageAgent, file, prompt, options);
        case "spreadsheet":
          return await executeSpreadsheetTask(
            spreadsheetAgent,
            file,
            prompt,
            options,
          );
        case "pdf":
          return await executePdfTask(pdfAgent, file, prompt, options);
        default:
          throw new Error(`Unknown agent type: ${type}`);
      }
    } catch (error) {
      return {
        success: false,
        data: null,
        model: "none",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  };

  const detectFileType = (file: File): AgentType | null => {
    const mimeType = file.type.toLowerCase();
    const extension = file.name.split(".").pop()?.toLowerCase();

    if (
      mimeType.startsWith("audio/") ||
      ["mp3", "wav", "m4a", "ogg", "flac"].includes(extension || "")
    ) {
      return "audio";
    }
    if (
      mimeType.startsWith("video/") ||
      ["mp4", "mov", "webm", "avi", "mkv"].includes(extension || "")
    ) {
      return "video";
    }
    if (
      mimeType.startsWith("image/") ||
      ["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp"].includes(
        extension || "",
      )
    ) {
      return "image";
    }
    if (
      mimeType.includes("spreadsheet") ||
      mimeType.includes("excel") ||
      mimeType.includes("csv") ||
      ["csv", "xlsx", "xls", "ods"].includes(extension || "")
    ) {
      return "spreadsheet";
    }
    if (mimeType === "application/pdf" || extension === "pdf") {
      return "pdf";
    }
    return null;
  };

  return { executeTask, detectFileType };
}

async function executeAudioTask(
  agent: any,
  file: File,
  prompt?: string,
  options?: any,
): Promise<AgentResult> {
  try {
    let data;
    if (prompt === "transcribe") {
      data = await agent.transcribe(file);
    } else {
      data = await agent.analyze(file, prompt || "summary");
    }
    return { success: true, data, model: "openai" };
  } catch (error) {
    return { success: false, data: null, model: "none", error: String(error) };
  }
}

async function executeVideoTask(
  agent: any,
  file: File,
  prompt?: string,
  options?: any,
): Promise<AgentResult> {
  try {
    let data;
    if (prompt === "transcribe") {
      data = await agent.transcribe(file);
    } else {
      data = await agent.analyze(file, prompt || "Describe this video");
    }
    return { success: true, data, model: "openai" };
  } catch (error) {
    return { success: false, data: null, model: "none", error: String(error) };
  }
}

async function executeImageTask(
  agent: any,
  file: File,
  prompt?: string,
  options?: any,
): Promise<AgentResult> {
  try {
    let data;
    if (prompt === "generate") {
      data = await agent.generate(prompt || "Generate an image", options);
    } else if (prompt === "extractText") {
      data = await agent.extractText(file);
    } else {
      data = await agent.describe(file);
    }
    return { success: true, data, model: "openai" };
  } catch (error) {
    return { success: false, data: null, model: "none", error: String(error) };
  }
}

async function executeSpreadsheetTask(
  agent: any,
  file: File,
  prompt?: string,
  options?: any,
): Promise<AgentResult> {
  try {
    let data;
    if (prompt === "create") {
      data = await agent.create(options);
    } else if (prompt === "edit") {
      data = await agent.edit(file, options?.instructions || "");
    } else {
      data = await agent.analyze(file);
    }
    return { success: true, data, model: "openai" };
  } catch (error) {
    return { success: false, data: null, model: "none", error: String(error) };
  }
}

async function executePdfTask(
  agent: any,
  file: File,
  prompt?: string,
  options?: any,
): Promise<AgentResult> {
  try {
    let data;
    if (prompt === "extractText") {
      data = await agent.extractText(file);
    } else if (prompt === "extractTables") {
      data = await agent.extractTables(file);
    } else if (prompt === "summarize") {
      data = await agent.summarize(file, options?.maxLength);
    } else {
      data = await agent.analyze(file, prompt);
    }
    return { success: true, data, model: "openai" };
  } catch (error) {
    return { success: false, data: null, model: "none", error: String(error) };
  }
}
```

## Exemplo de Uso

```typescript
function FileProcessor() {
  const { executeTask, detectFileType } = useOrchestrator();
  const [result, setResult] = useState<AgentResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileType = detectFileType(file);
    if (!fileType) {
      alert("Unsupported file type");
      return;
    }

    setLoading(true);
    try {
      const task: AgentTask = {
        type: fileType,
        file,
        prompt: "analyze", // ou "transcribe", "describe", etc.
      };
      const result = await executeTask(task);
      setResult(result);
    } catch (error) {
      console.error("Processing failed:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <input type="file" onChange={handleFileUpload} />
      {loading && <p>Processing...</p>}
      {result && (
        <div>
          <p>Success: {result.success ? "Yes" : "No"}</p>
          <p>Model: {result.model}</p>
          <pre>{JSON.stringify(result.data, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
```
