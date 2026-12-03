# Agente de Vídeo

## Capacidades

| Capacidade            | OpenAI        | Gemini             | Ollama           |
| --------------------- | ------------- | ------------------ | ---------------- |
| Extração de frames    | `gpt-4o-mini` | `gemini-2.0-flash` | `llava`          |
| Análise visual        | `gpt-4o-mini` | `gemini-2.0-flash` | `llava`          |
| Transcrição de áudio  | `whisper-1`   | -                  | `whisper`        |
| Geração de thumbnails | -             | -                  | `ffmpeg` (local) |

## Formatos Suportados

- `.mp4` — MPEG-4 Video
- `.mov` — QuickTime Movie
- `.webm` — WebM Video
- `.avi` — Audio Video Interleave
- `.mkv` — Matroska Video

## Hook: `useVideoAgent`

```typescript
interface UseVideoAgentReturn {
  extractFrames: (file: File, timestamps: number[]) => Promise<string[]>;
  analyze: (file: File, prompt: string) => Promise<string>;
  transcribe: (file: File) => Promise<string>;
  generateThumbnail: (file: File, timestamp?: number) => Promise<string>;
  loading: boolean;
  error: string | null;
  progress: number;
}
```

## Exemplo de Uso

```typescript
function VideoAnalysisComponent() {
  const { extractFrames, analyze, transcribe, loading, error } = useVideoAgent();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Extrair frames específicos
    const frames = await extractFrames(file, [0, 5, 10, 15]);
    console.log("Frames:", frames);

    // Análise conteúdo
    const analysis = await analyze(file, "Descreva o que acontece neste vídeo");
    console.log("Análise:", analysis);

    // Transcrição de áudio
    const transcription = await transcribe(file);
    console.log("Transcrição:", transcription);
  };

  return (
    <div>
      <input type="file" accept="video/*" onChange={handleFileChange} />
      {loading && <p>Processando vídeo...</p>}
      {error && <p className="text-red-500">{error}</p>}
    </div>
  );
}
```

## Implementação do Hook

```typescript
import { useState, useCallback } from "react";
import { executeWithFallback } from "../lib/agents/models";

export function useVideoAgent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const extractFrames = useCallback(
    async (file: File, timestamps: number[]): Promise<string[]> => {
      setLoading(true);
      setError(null);
      setProgress(0);

      try {
        const frames = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await extractFramesWithOpenAI(file, timestamps);
          } else if (model === "gemini") {
            return await extractFramesWithGemini(file, timestamps);
          } else if (model === "ollama") {
            return await extractFramesWithOllama(file, timestamps);
          }
          throw new Error(`Model ${model} not supported`);
        });
        setProgress(100);
        return frames;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Frame extraction failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const analyze = useCallback(
    async (file: File, prompt: string): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await analyzeVideoWithOpenAI(file, prompt);
          } else if (model === "gemini") {
            return await analyzeVideoWithGemini(file, prompt);
          } else if (model === "ollama") {
            return await analyzeVideoWithOllama(file, prompt);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Video analysis failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const transcribe = useCallback(async (file: File): Promise<string> => {
    setLoading(true);
    setError(null);

    try {
      const result = await executeWithFallback(
        async (model) => {
          if (model === "openai") {
            return await transcribeVideoWithOpenAI(file);
          } else if (model === "ollama") {
            return await transcribeVideoWithOllama(file);
          }
          throw new Error(`Model ${model} not supported for transcription`);
        },
        ["openai", "ollama"],
      );
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const generateThumbnail = useCallback(
    async (file: File, timestamp = 0): Promise<string> => {
      // Implementação local com ffmpeg ou canvas
      // ...
    },
    [],
  );

  return {
    extractFrames,
    analyze,
    transcribe,
    generateThumbnail,
    loading,
    error,
    progress,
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
