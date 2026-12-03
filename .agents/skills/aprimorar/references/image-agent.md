# Agente de Imagens

## Capacidades

| Capacidade              | OpenAI        | Gemini                    | Ollama             |
| ----------------------- | ------------- | ------------------------- | ------------------ |
| Análise de imagem       | `gpt-4o-mini` | `gemini-2.0-flash`        | `llava`            |
| Geração de imagem       | `dall-e-3`    | `imagen-3.0-generate-002` | `stable-diffusion` |
| OCR (extração de texto) | `gpt-4o-mini` | `gemini-2.0-flash`        | `llava`            |
| Classificação           | `gpt-4o-mini` | `gemini-2.0-flash`        | `llava`            |

## Formatos Suportados

- `.jpg` / `.jpeg` — Joint Photographic Experts Group
- `.png` — Portable Network Graphics
- `.webp` — WebP Image
- `.gif` — Graphics Interchange Format
- `.svg` — Scalable Vector Graphics
- `.bmp` — Bitmap Image

## Hook: `useImageAgent`

```typescript
interface UseImageAgentReturn {
  describe: (file: File) => Promise<string>;
  generate: (
    prompt: string,
    options?: ImageGenerationOptions,
  ) => Promise<string>;
  extractText: (file: File) => Promise<string>;
  classify: (file: File) => Promise<string[]>;
  loading: boolean;
  error: string | null;
}

interface ImageGenerationOptions {
  size?: "256x256" | "512x512" | "1024x1024" | "1792x1024" | "1024x1792";
  quality?: "standard" | "hd";
  style?: "vivid" | "natural";
}
```

## Exemplo de Uso

```typescript
function ImageAnalysisComponent() {
  const { describe, generate, extractText, loading, error } = useImageAgent();

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Descrever imagem
    const description = await describe(file);
    console.log("Descrição:", description);

    // Extrair texto (OCR)
    const text = await extractText(file);
    console.log("Texto extraído:", text);
  };

  const handleGenerate = async () => {
    const imageUrl = await generate("Logo moderno para startup de tecnologia", {
      size: "1024x1024",
      quality: "hd",
      style: "vivid",
    });
    console.log("Imagem gerada:", imageUrl);
  };

  return (
    <div>
      <input type="file" accept="image/*" onChange={handleFileChange} />
      <button onClick={handleGenerate}>Gerar Imagem</button>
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

export function useImageAgent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const describe = useCallback(async (file: File): Promise<string> => {
    setLoading(true);
    setError(null);

    try {
      const result = await executeWithFallback(async (model) => {
        if (model === "openai") {
          return await describeImageWithOpenAI(file);
        } else if (model === "gemini") {
          return await describeImageWithGemini(file);
        } else if (model === "ollama") {
          return await describeImageWithOllama(file);
        }
        throw new Error(`Model ${model} not supported`);
      });
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image description failed");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const generate = useCallback(
    async (
      prompt: string,
      options?: ImageGenerationOptions,
    ): Promise<string> => {
      setLoading(true);
      setError(null);

      try {
        const result = await executeWithFallback(async (model) => {
          if (model === "openai") {
            return await generateImageWithOpenAI(prompt, options);
          } else if (model === "gemini") {
            return await generateImageWithGemini(prompt, options);
          } else if (model === "ollama") {
            return await generateImageWithOllama(prompt, options);
          }
          throw new Error(`Model ${model} not supported`);
        });
        return result;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Image generation failed",
        );
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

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

  const classify = useCallback(async (file: File): Promise<string[]> => {
    setLoading(true);
    setError(null);

    try {
      const result = await executeWithFallback(async (model) => {
        if (model === "openai") {
          return await classifyImageWithOpenAI(file);
        } else if (model === "gemini") {
          return await classifyImageWithGemini(file);
        } else if (model === "ollama") {
          return await classifyImageWithOllama(file);
        }
        throw new Error(`Model ${model} not supported`);
      });
      return result;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Image classification failed",
      );
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { describe, generate, extractText, classify, loading, error };
}
```

## Variáveis de Ambiente

```env
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
OLLAMA_API_KEY=...
OLLAMA_BASE_URL=http://localhost:11434
```
