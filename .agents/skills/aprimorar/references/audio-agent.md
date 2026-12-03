# Agente de Áudio

## Capacidades

| Capacidade            | OpenAI        | Gemini             | Ollama            |
| --------------------- | ------------- | ------------------ | ----------------- |
| Transcrição           | `whisper-1`   | -                  | `whisper` (local) |
| Análise de sentimento | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b`     |
| Resumo de áudio       | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b`     |
| Extração de tópicos   | `gpt-4o-mini` | `gemini-2.0-flash` | `gpt-oss:20b`     |

## Formatos Suportados

- `.mp3` — MPEG Audio Layer III
- `.wav` — Waveform Audio File Format
- `.m4a` — MPEG-4 Audio
- `.ogg` — Ogg Vorbis
- `.flac` — Free Lossless Audio Codec
- `.webm` — WebM Audio

## Hook: `useAudioAgent`

```typescript
interface UseAudioAgentReturn {
  transcribe: (file: File) => Promise<string>;
  analyze: (
    file: File,
    type: "sentiment" | "topics" | "summary",
  ) => Promise<string>;
  loading: boolean;
  error: string | null;
  progress: number;
}
```

## Exemplo de Uso

```typescript
function AudioAnalysisComponent() {
  const { transcribe, analyze, loading, error } = useAudioAgent();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Transcrever
    const transcription = await transcribe(file);
    console.log("Transcrição:", transcription);

    // Analisar sentimento
    const sentiment = await analyze(file, "sentiment");
    console.log("Sentimento:", sentiment);
  };

  return (
    <div>
      <input type="file" accept="audio/*" onChange={handleFileChange} />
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

export function useAudioAgent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const transcribe = useCallback(async (file: File): Promise<string> => {
    setLoading(true);
    setError(null);
    setProgress(0);

    try {
      const result = await executeWithFallback(
        async (model) => {
          setProgress(30);
          // Implementação específica por modelo
          if (model === "openai") {
            return await transcribeWithOpenAI(file);
          } else if (model === "ollama") {
            return await transcribeWithOllama(file);
          }
          throw new Error(`Model ${model} not supported for transcription`);
        },
        ["openai", "ollama"], // Gemini não suporta transcrição
      );
      setProgress(100);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const analyze = useCallback(
    async (
      file: File,
      type: "sentiment" | "topics" | "summary",
    ): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        // Primeiro transcreve, depois analisa
        const transcription = await transcribe(file);

        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await analyzeWithOpenAI(transcription, type);
          } else if (model === "gemini") {
            return await analyzeWithGemini(transcription, type);
          } else if (model === "ollama") {
            return await analyzeWithOllama(transcription, type);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Analysis failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [transcribe],
  );

  return { transcribe, analyze, loading, error, progress };
}
```

## Variáveis de Ambiente

```env
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
OLLAMA_API_KEY=...
OLLAMA_BASE_URL=http://localhost:11434
```
