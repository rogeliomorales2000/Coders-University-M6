import { useEffect, useState } from "react";
import { Loader2, Play, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { McpServer, McpTestResult } from "../api/types";
import { useTestMcpServer } from "../api/mcp.queries";
import { apiErrorMessage } from "../lib/error-mapping";
import { CallToolDialog } from "./call-tool-dialog";

interface TestConnectionDialogProps {
  server: McpServer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TestConnectionDialog({
  server,
  open,
  onOpenChange,
}: TestConnectionDialogProps) {
  const { mutate, reset, isPending } = useTestMcpServer();
  const [result, setResult] = useState<McpTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [callOpen, setCallOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError(null);
    setCallOpen(false);
    reset();
  }, [open, reset]);

  function handleTest() {
    if (!server) return;
    setError(null);
    setResult(null);
    mutate(server.id, {
      onSuccess: setResult,
      onError: (failure) => setError(apiErrorMessage(failure)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Testar conexão</DialogTitle>
          <DialogDescription>
            {server
              ? `Conectando a ${server.name} para listar as ferramentas expostas.`
              : "Teste de conexão do servidor MCP."}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border border-border bg-muted/20 p-8 text-center">
          {error ? (
            <div role="alert">
              <p className="text-[13px] font-medium text-destructive">
                Falha na conexão
              </p>
              <p className="mt-1 text-[12px] text-muted-foreground">{error}</p>
            </div>
          ) : result ? (
            result.tools.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Nenhuma ferramenta exposta por este servidor.
              </p>
            ) : (
              <Table>
                <TableCaption className="sr-only">
                  Ferramentas descobertas via tools/list
                </TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Ferramenta</TableHead>
                    <TableHead>Descrição</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.tools.map((tool) => (
                    <TableRow key={tool.name} className="h-11">
                      <TableCell className="pl-4 font-mono text-[12px]">
                        {tool.name}
                      </TableCell>
                      <TableCell className="text-[12px] text-muted-foreground">
                        {tool.description ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : (
            <div>
              <PlugZap
                className="mx-auto size-6 text-primary"
                aria-hidden="true"
              />
              <p className="mt-3 text-[13px] text-muted-foreground">
                Clique em testar para descobrir as ferramentas disponíveis.
              </p>
            </div>
          )}
        </div>

        {result ? (
          <p className="font-mono text-[11px] text-muted-foreground">
            {result.tools.length} ferramenta(s) em {result.durationMs} ms
          </p>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {result && result.tools.length > 0 ? (
            <Button variant="outline" onClick={() => setCallOpen(true)}>
              <Play className="size-4" aria-hidden="true" />
              Executar tool
            </Button>
          ) : null}
          <Button onClick={handleTest} disabled={isPending || !server}>
            {isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {result ? "Testar novamente" : "Testar conexão"}
          </Button>
        </DialogFooter>
        <CallToolDialog
          server={server}
          open={callOpen}
          onOpenChange={setCallOpen}
          availableTools={result?.tools ?? []}
        />
      </DialogContent>
    </Dialog>
  );
}
