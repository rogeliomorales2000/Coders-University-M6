import { useEffect, useState } from "react";
import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { McpServer, McpTool } from "../api/types";
import { useCallMcpTool } from "../api/mcp.queries";
import { apiErrorMessage } from "../lib/error-mapping";

interface CallToolDialogProps {
  server: McpServer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableTools?: McpTool[];
}

export function CallToolDialog({
  server,
  open,
  onOpenChange,
  availableTools = [],
}: CallToolDialogProps) {
  const { mutate, reset, isPending } = useCallMcpTool();
  const [toolName, setToolName] = useState("");
  const [argsJson, setArgsJson] = useState("{}");
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const availableToolNames = availableTools.map((t) => t.name).join("|");

  useEffect(() => {
    if (!open) return;
    setToolName(availableTools[0]?.name ?? "");
    setArgsJson("{}");
    setResult(null);
    setError(null);
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, availableToolNames]);

  function handleCall() {
    if (!server) return;
    setError(null);
    setResult(null);
    let parsedArgs: Record<string, unknown> | undefined;
    try {
      const trimmed = argsJson.trim();
      if (trimmed && trimmed !== "{}") {
        parsedArgs = JSON.parse(trimmed) as Record<string, unknown>;
      }
    } catch {
      setError("JSON de argumentos inválido.");
      return;
    }
    mutate(
      { id: server.id, toolName: toolName.trim(), arguments: parsedArgs },
      {
        onSuccess: (res) => setResult(res.data),
        onError: (failure) => setError(apiErrorMessage(failure)),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Chamar tool do MCP</DialogTitle>
          <DialogDescription>
            {server
              ? `Executar uma tool no servidor "${server.name}".`
              : "Executar tool em servidor MCP."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="mcp-tool-name">Nome da tool</Label>
            {availableTools.length > 0 ? (
              <select
                id="mcp-tool-name"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 py-1 text-sm"
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
              >
                <option value="">Selecione...</option>
                {availableTools.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <Input
                  id="mcp-tool-name"
                  autoFocus
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  placeholder="ex: get_issues"
                />
                <p className="text-[11px] text-muted-foreground">
                  Dica: use “Testar conexão” primeiro para ver as tools
                  disponíveis, ou digite o nome manualmente.
                </p>
              </>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="mcp-tool-args">Argumentos (JSON)</Label>
            <Textarea
              id="mcp-tool-args"
              value={argsJson}
              onChange={(e) => setArgsJson(e.target.value)}
              placeholder='{"key": "value"}'
              rows={4}
              className="font-mono text-[12px]"
            />
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        ) : null}

        {result !== null ? (
          <div className="rounded-md border border-border bg-muted/30 p-3">
            <p className="mb-2 text-[11px] font-medium text-muted-foreground">
              Resultado:
            </p>
            <pre className="max-h-64 overflow-auto text-[12px]">
              {typeof result === "string"
                ? result
                : JSON.stringify(result, null, 2)}
            </pre>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button
            onClick={handleCall}
            disabled={isPending || !server || !toolName.trim()}
          >
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
            Executar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
