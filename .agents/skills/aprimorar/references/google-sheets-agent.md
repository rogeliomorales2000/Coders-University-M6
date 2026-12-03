# Agente Google Sheets

## Capacidades

| Capacidade           | Descrição                              |
| -------------------- | -------------------------------------- |
| Leitura de planilhas | Ler dados de planilhas online          |
| Escrita de planilhas | Escrever dados em planilhas online     |
| Sincronização        | Sincronizar dados entre sistemas       |
| Colaboração          | Trabalhar com planilhas compartilhadas |
| Formatação           | Aplicar formatação condicional         |
| Fórmulas             | Inserir fórmulas complexas             |

## Pré-requisitos

1. **Google Cloud Console:**
   - Criar projeto
   - Ativar Google Sheets API
   - Criar credenciais (OAuth 2.0 ou Service Account)
   - Configurar escopos: `https://www.googleapis.com/auth/spreadsheets`

2. **Variáveis de Ambiente:**
   ```env
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:5173/auth/google/callback
   GOOGLE_API_KEY=...
   ```

## Hook: `useGoogleSheetsAgent`

```typescript
interface UseGoogleSheetsAgentReturn {
  connect: () => Promise<void>;
  disconnect: () => void;
  isConnected: boolean;
  readSheet: (spreadsheetId: string, range: string) => Promise<SheetData>;
  writeSheet: (
    spreadsheetId: string,
    range: string,
    values: unknown[][],
  ) => Promise<void>;
  createSheet: (title: string, headers: string[]) => Promise<string>;
  syncData: (
    spreadsheetId: string,
    data: Record<string, unknown>[],
  ) => Promise<void>;
  loading: boolean;
  error: string | null;
}

interface SheetData {
  headers: string[];
  rows: string[][];
  range: string;
}
```

## Exemplo de Uso

```typescript
function GoogleSheetsComponent() {
  const { connect, disconnect, isConnected, readSheet, writeSheet, loading, error } = useGoogleSheetsAgent();

  const handleConnect = async () => {
    await connect();
  };

  const handleRead = async () => {
    const data = await readSheet("spreadsheet-id", "A1:D10");
    console.log("Headers:", data.headers);
    console.log("Rows:", data.rows);
  };

  const handleWrite = async () => {
    await writeSheet("spreadsheet-id", "A1:D3", [
      ["Nome", "Email", "Telefone", "Cidade"],
      ["João", "joao@email.com", "123456789", "São Paulo"],
      ["Maria", "maria@email.com", "987654321", "Rio de Janeiro"],
    ]);
  };

  return (
    <div>
      {!isConnected ? (
        <button onClick={handleConnect}>Conectar com Google Sheets</button>
      ) : (
        <>
          <button onClick={handleRead}>Ler Planilha</button>
          <button onClick={handleWrite}>Escrever na Planilha</button>
          <button onClick={disconnect}>Desconectar</button>
        </>
      )}
      {loading && <p>Sincronizando...</p>}
      {error && <p className="text-red-500">{error}</p>}
    </div>
  );
}
```

## Implementação do Hook

```typescript
import { useState, useCallback, useEffect } from "react";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

export function useGoogleSheetsAgent() {
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    // Verificar se há token salvo
    const savedToken = localStorage.getItem("google_access_token");
    if (savedToken) {
      setAccessToken(savedToken);
      setIsConnected(true);
    }
  }, []);

  const connect = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const redirectUri = process.env.GOOGLE_REDIRECT_URI;

      const params = new URLSearchParams({
        client_id: clientId!,
        redirect_uri: redirectUri!,
        response_type: "token",
        scope: "https://www.googleapis.com/auth/spreadsheets",
        access_type: "online",
      });

      window.location.href = `${GOOGLE_AUTH_URL}?${params.toString()}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem("google_access_token");
    setAccessToken(null);
    setIsConnected(false);
  }, []);

  const readSheet = useCallback(
    async (spreadsheetId: string, range: string): Promise<SheetData> => {
      if (!accessToken) throw new Error("Not connected");

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `${GOOGLE_SHEETS_API}/${spreadsheetId}/values/${range}`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        if (!response.ok) {
          throw new Error(`Google Sheets API error: ${response.status}`);
        }

        const data = await response.json();
        const rows = data.values || [];
        const headers = rows[0] || [];
        const dataRows = rows.slice(1);

        return { headers, rows: dataRows, range: data.range };
      } catch (err) {
        setError(err instanceof Error ? err.message : "Read failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [accessToken],
  );

  const writeSheet = useCallback(
    async (
      spreadsheetId: string,
      range: string,
      values: unknown[][],
    ): Promise<void> => {
      if (!accessToken) throw new Error("Not connected");

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `${GOOGLE_SHEETS_API}/${spreadsheetId}/values/${range}?valueInputOption=RAW`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ values }),
          },
        );

        if (!response.ok) {
          throw new Error(`Google Sheets API error: ${response.status}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Write failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [accessToken],
  );

  const createSheet = useCallback(
    async (title: string, headers: string[]): Promise<string> => {
      if (!accessToken) throw new Error("Not connected");

      setLoading(true);
      setError(null);

      try {
        const response = await fetch(GOOGLE_SHEETS_API, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            properties: { title },
            sheets: [
              {
                properties: { title: "Sheet1" },
                data: [
                  {
                    startRow: 0,
                    startColumn: 0,
                    rowData: [
                      {
                        values: headers.map((h) => ({
                          userEnteredValue: { stringValue: h },
                        })),
                      },
                    ],
                  },
                ],
              },
            ],
          }),
        });

        if (!response.ok) {
          throw new Error(`Google Sheets API error: ${response.status}`);
        }

        const data = await response.json();
        return data.spreadsheetId;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Create failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [accessToken],
  );

  const syncData = useCallback(
    async (
      spreadsheetId: string,
      data: Record<string, unknown>[],
    ): Promise<void> => {
      if (!accessToken) throw new Error("Not Connected");

      setLoading(true);
      setError(null);

      try {
        // Ler headers existentes
        const sheetData = await readSheet(spreadsheetId, "A1:Z1");
        const headers = sheetData.headers;

        // Converter dados para formato de array
        const values = data.map((row) =>
          headers.map((header) => String(row[header] ?? "")),
        );

        // Escrever dados
        await writeSheet(spreadsheetId, `A2:Z${values.length + 1}`, values);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sync failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [accessToken, readSheet, writeSheet],
  );

  return {
    connect,
    disconnect,
    isConnected,
    readSheet,
    writeSheet,
    createSheet,
    syncData,
    loading,
    error,
  };
}
```

## Variáveis de Ambiente

```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:5173/auth/google/callback
GOOGLE_API_KEY=...
```
