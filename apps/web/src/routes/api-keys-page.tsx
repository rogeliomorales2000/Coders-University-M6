import { useState } from "react";
import {
  useApiKeysQuery,
  useCreateApiKeyMutation,
  useRevokeApiKeyMutation,
} from "@/features/api-keys/api/api-keys.queries";
import type { ApiKeyCreated } from "@/features/api-keys/api/types";

export function ApiKeysPage() {
  const { data, isLoading, isError } = useApiKeysQuery();
  const createMutation = useCreateApiKeyMutation();
  const revokeMutation = useRevokeApiKeyMutation();
  const [name, setName] = useState("");
  const [newSecret, setNewSecret] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const result: ApiKeyCreated = await createMutation.mutateAsync(
        name.trim() || null,
      );
      setNewSecret(result.secret);
      setName("");
    } catch {
      // error handled by mutation state if needed
    }
  }

  async function handleRevoke(id: string) {
    if (!confirm("Revogar esta API key? Esta ação não pode ser desfeita."))
      return;
    try {
      await revokeMutation.mutateAsync(id);
    } catch {
      // ignore
    }
  }

  const keys = data?.data ?? [];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">API Keys</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Crie e revogue API keys para autenticar no MCP exposto (Authorization:
          Bearer).
        </p>
      </div>

      {newSecret && (
        <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-4 space-y-2">
          <p className="text-sm font-medium text-amber-200">
            Copie sua API key agora. Ela não será exibida novamente.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded bg-black/40 px-3 py-2 text-sm break-all">
              {newSecret}
            </code>
            <button
              type="button"
              className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
              onClick={() => {
                void navigator.clipboard.writeText(newSecret);
              }}
            >
              Copiar
            </button>
          </div>
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={() => setNewSecret(null)}
          >
            Fechar
          </button>
        </div>
      )}

      <form onSubmit={handleCreate} className="flex gap-2 items-end">
        <div className="flex-1">
          <label className="block text-xs text-muted-foreground mb-1">
            Nome (opcional)
          </label>
          <input
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: meu-cliente-mcp"
            maxLength={100}
          />
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          {createMutation.isPending ? "Criando..." : "Criar API key"}
        </button>
      </form>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      )}
      {isError && (
        <p className="text-sm text-red-400">Erro ao carregar API keys.</p>
      )}

      {!isLoading && keys.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma API key criada.</p>
      )}

      {keys.length > 0 && (
        <div className="rounded-md border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className="text-left px-3 py-2">Nome</th>
                <th className="text-left px-3 py-2">Prefixo</th>
                <th className="text-left px-3 py-2">Status</th>
                <th className="text-left px-3 py-2">Expira em</th>
                <th className="text-left px-3 py-2">Ações</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-t">
                  <td className="px-3 py-2">{k.name || "—"}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {k.keyPrefix || "—"}
                  </td>
                  <td className="px-3 py-2">
                    {k.status === "active" && (
                      <span className="text-green-400">Ativa</span>
                    )}
                    {k.status === "expired" && (
                      <span className="text-yellow-400">Expirada</span>
                    )}
                    {k.status === "revoked" && (
                      <span className="text-red-400">Revogada</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {new Date(k.expiresAt).toLocaleString("pt-BR")}
                  </td>
                  <td className="px-3 py-2">
                    {k.status === "active" && (
                      <button
                        type="button"
                        className="text-xs text-red-400 underline disabled:opacity-50"
                        disabled={revokeMutation.isPending}
                        onClick={() => void handleRevoke(k.id)}
                      >
                        Revogar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
