---
name: aprimorar
description: Agentes especializados em mídia (áudio, vídeo, imagens) e planilhas (CSV, XLSX, Google Sheets, PDF) para o InTech CRM. Use SEMPRE que o usuário mencionar análise ou geração de áudio, vídeo, imagens, criação/edição/análise de planilhas, extração de dados de PDF, ou quiser processar arquivos multimídia. Cada agente usa o melhor modelo disponível (OpenAI, Gemini, Ollama) com fallback automático entre eles.
---

# Aprimorar - Agentes Especializados em Mídia e Planilhas

## Visão Geral

O sistema de agentes especializados permite processar, analisar e gerar conteúdo multimídia e planilhas usando os melhores modelos disponíveis (OpenAI, Gemini, Ollama) com fallback automático.

## Arquitetura Híbrida

```
┌─────────────────────────────────────────────────────────────┐
│                    Orquestrador (Orchestrator)                │
│         Decide qual agente usar baseado na tarefa            │
└─────────────┬───────────────┬───────────────┬───────────────┘
              │               │               │
    ┌─────────▼─────┐ ┌──────▼──────┐ ┌──────▼──────┐
    │ Agente Áudio  │ │ Agente Vídeo│ │Agente Imagem│
    │  (React Hook) │ │ (React Hook)│ │ (React Hook)│
    └─────────┬─────┘ └──────┬──────┘ └──────┬──────┘
              │               │               │
    ┌─────────▼─────┐ ┌──────▼──────┐ ┌──────▼──────┐
    │Agente Planilha│ │ Agente PDF  │ │  Agente     │
    │  (React Hook) │ │ (React Hook)│ │  Google     │
    └─────────┬─────┘ └──────┬──────┘ └──────┬──────┘
              │               │               │
              └───────────────┼───────────────┘
                              │
              ┌───────────────▼───────────────┐
              │     Camada de Modelos          │
              │  OpenAI → Gemini → Ollama      │
              │  (fallback automático)         │
              └───────────────────────────────┘
```

## Agentes Especializados

### 1. Agente de Áudio (`useAudioAgent`)

**Capacidades:**

- Transcrição de áudio para texto (Whisper)
- Análise de sentimento em áudios
- Extração de informações de reuniões
- Geração de resumos de áudios

**Modelos:**

- OpenAI: `whisper-1` (transcrição), `gpt-4o-mini` (análise)
- Gemini: `gemini-2.0-flash` (análise)
- Ollama: `whisper` (local, se disponível)

**Quando usar:**

- Usuário envia arquivo de áudio (.mp3, .wav, .m4a, .ogg)
- Precisa transcrever reuniões ou entrevistas
- Quer analisar sentimento de chamadas

### 2. Agente de Vídeo (`useVideoAgent`)

**Capacidades:**

- Extração de frames de vídeo
- Análise de conteúdo visual
- Geração de thumbnails
- Transcrição de áudio de vídeo

**Modelos:**

- OpenAI: `gpt-4o-mini` (análise visual)
- Gemini: `gemini-2.0-flash` (análise visual)
- Ollama: `llava` (análise visual local)

**Quando usar:**

- Usuário envia arquivo de vídeo (.mp4, .mov, .webm)
- Precisa extrair momentos específicos
- Quer gerar resumos de vídeos

### 3. Agente de Imagens (`useImageAgent`)

**Capacidades:**

- Análise e descrição de imagens
- Geração de imagens a partir de texto
- Extração de texto de imagens (OCR)
- Classificação de imagens

**Modelos:**

- OpenAI: `gpt-4o-mini` (análise), `dall-e-3` (geração)
- Gemini: `gemini-2.0-flash` (análise), `imagen-3.0-generate-002` (geração)
- Ollama: `llava` (análise), `stable-diffusion` (geração)

**Quando usar:**

- Usuário envia imagem (.jpg, .png, .webp, .gif)
- Precisa descrever ou analisar imagem
- Quer gerar imagem a partir de prompt

### 4. Agente de Planilhas (`useSpreadsheetAgent`)

**Capacidades:**

- Criação de planilhas (CSV, XLSX)
- Edição de planilhas existentes
- Análise de dados e geração de insights
- Fórmulas e cálculos automáticos
- Gráficos e visualizações

**Modelos:**

- OpenAI: `gpt-4o-mini` (análise e fórmulas)
- Gemini: `gemini-2.0-flash` (análise)
- Ollama: `gpt-oss:20b` (análise local)

**Quando usar:**

- Usuário envia planilha (.csv, .xlsx)
- Precisa criar planilha do zero
- Quer analisar dados e gerar gráficos
- Precisa de fórmulas complexas

### 5. Agente de PDF (`usePdfAgent`)

**Capacidades:**

- Extração de texto de PDFs
- Extração de tabelas de PDFs
- Análise de documentos
- Geração de resumos

**Modelos:**

- OpenAI: `gpt-4o-mini` (análise)
- Gemini: `gemini-2.0-flash` (análise)
- Ollama: `gpt-oss:20b` (análise local)

**Quando usar:**

- Usuário envia PDF (.pdf)
- Precisa extrair tabelas ou texto
- Quer resumir documento longo

### 6. Agente Google Sheets (`useGoogleSheetsAgent`)

**Capacidades:**

- Integração com Google Sheets API
- Leitura e escrita de planilhas online
- Sincronização de dados
- Colaboração em tempo real

**Quando usar:**

- Usuário quer conectar com Google Sheets
- Precisa sincronizar dados com planilha online
- Quer colaborar com equipe em planilha compartilhada

## Fallback entre Modelos

Sempre tente os modelos nesta ordem até concluir a tarefa:

1. **OpenAI** (padrão) — melhor qualidade geral
2. **Gemini** — fallback se OpenAI falhar
3. **Ollama** — último recurso, modelo local

```typescript
async function executeWithFallback<T>(
  task: (model: string) => Promise<T>,
  models: string[] = ["openai", "gemini", "ollama"],
): Promise<T> {
  for (const model of models) {
    try {
      return await task(model);
    } catch (error) {
      console.warn(`Model ${model} failed:`, error);
      continue;
    }
  }
  throw new Error("All models failed");
}
```

## Estrutura de Arquivos (Frontend)

```
apps/app/src/
├── hooks/
│   ├── useAudioAgent.ts      # Agente de áudio
│   ├── useVideoAgent.ts      # Agente de vídeo
│   ├── useImageAgent.ts      # Agente de imagens
│   ├── useSpreadsheetAgent.ts # Agente de planilhas
│   ├── usePdfAgent.ts        # Agente de PDF
│   └── useGoogleSheetsAgent.ts # Agente Google Sheets
├── lib/
│   └── agents/
│       ├── orchestrator.ts   # Orquestrador central
│       ├── models.ts         # Configuração de modelos
│       └── types.ts          # Tipos compartilhados
└── components/
    └── agents/
        ├── AudioUploader.tsx
        ├── VideoUploader.tsx
        ├── ImageUploader.tsx
        ├── SpreadsheetEditor.tsx
        ├── PdfUploader.tsx
        └── GoogleSheetsConnector.tsx
```

## Padrões de Uso

### 1. Análise de Áudio

```typescript
const { transcribe, analyze, loading, error } = useAudioAgent();

// Transcrever áudio
const transcription = await transcribe(audioFile);

// Analisar sentimento
const sentiment = await analyze(audioFile, "sentiment");
```

### 2. Criação de Planilha

```typescript
const { create, analyze, loading, error } = useSpreadsheetAgent();

// Criar planilha a partir de dados
const spreadsheet = await create({
  name: "Vendas Q4",
  columns: ["Data", "Produto", "Valor"],
  data: salesData,
  format: "xlsx",
});

// Analisar planilha existente
const insights = await analyze(spreadsheetFile);
```

### 3. Análise de Imagem

```typescript
const { describe, generate, loading, error } = useImageAgent();

// Descrever imagem
const description = await describe(imageFile);

// Gerar imagem a partir de texto
const image = await generate("Logo para empresa de tecnologia");
```

## Boas Práticas

1. **Sempre use fallback** — nunca dependa de um único modelo
2. **Valide arquivos** — verifique tipo e tamanho antes de processar
3. **Mostre progresso** — use loading states para feedback
4. **Trate erros** — capture e exiba erros de forma amigável
5. **Cache resultados** — evite reprocessar arquivos idênticos
6. **Respeite limites** — verifique tokens e custos antes de processar

## Referências

- [Agente de Áudio](./references/audio-agent.md)
- [Agente de Vídeo](./references/video-agent.md)
- [Agente de Imagens](./references/image-agent.md)
- [Agente de Planilhas](./references/spreadsheet-agent.md)
- [Agente de PDF](./references/pdf-agent.md)
- [Agente Google Sheets](./references/google-sheets-agent.md)
- [Orquestrador](./references/orchestrator.md)
- [Fallback de Modelos](./references/model-fallback.md)
