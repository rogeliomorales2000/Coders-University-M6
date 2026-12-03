import { useState } from "react";
import {
  Loader2,
  PlugZap,
  Plus,
  RefreshCw,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useMcpServers } from "@/features/mcp/api/mcp.queries";
import type { McpServer } from "@/features/mcp/api/types";
import { CallToolDialog } from "@/features/mcp/components/call-tool-dialog";
import { DeleteMcpDialog } from "@/features/mcp/components/delete-mcp-dialog";
import { McpFormDialog } from "@/features/mcp/components/mcp-form-dialog";
import { McpTable } from "@/features/mcp/components/mcp-table";
import { TestConnectionDialog } from "@/features/mcp/components/test-connection-dialog";
import { apiErrorMessage } from "@/features/mcp/lib/error-mapping";

export function McpListPage() {
  const query = useMcpServers();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<McpServer | null>(null);
  const [testing, setTesting] = useState<McpServer | null>(null);
  const [callingTool, setCallingTool] = useState<McpServer | null>(null);
  const [deleting, setDeleting] = useState<McpServer | null>(null);

  const servers = query.data?.data ?? [];

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(server: McpServer) {
    setEditing(server);
    setFormOpen(true);
  }

  return (
    <>
      <PageHeader
        eyebrow={<span className="technical-label">Integrações</span>}
        title="Servidores MCP"
        description="Cadastre servidores remotos, gerencie credenciais e descubra as ferramentas disponíveis antes de conectá-las a qualquer IA."
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" />
            Novo servidor
          </Button>
        }
      />

      {query.isPending ? (
        <div className="grid place-items-center rounded-lg border border-border bg-card py-20">
          <Loader2
            className="size-5 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">
            Carregando servidores
          </p>
        </div>
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center"
        >
          <TriangleAlert
            className="mx-auto size-6 text-destructive"
            aria-hidden="true"
          />
          <p className="mt-3 text-[13px] font-medium text-foreground">
            Não foi possível carregar os servidores.
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {apiErrorMessage(query.error)}
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden="true" />
            Tentar novamente
          </Button>
        </div>
      ) : servers.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PlugZap aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Nenhum servidor MCP cadastrado</EmptyTitle>
              <EmptyDescription>
                Adicione um servidor remoto para testar a conexão e listar suas
                ferramentas.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={openCreate}>
                <Plus aria-hidden="true" />
                Cadastrar servidor
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <>
          <p className="technical-label mb-3">
            {servers.length} servidor(es) cadastrado(s)
          </p>
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="overflow-x-auto">
              <McpTable
                servers={servers}
                onEdit={openEdit}
                onTest={setTesting}
                onCallTool={setCallingTool}
                onDelete={setDeleting}
              />
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <SearchX className="size-3.5" aria-hidden="true" />
            As credenciais ficam cifradas e nunca são exibidas após o cadastro.
          </p>
        </>
      )}

      <McpFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        server={editing}
      />
      <TestConnectionDialog
        open={Boolean(testing)}
        onOpenChange={(open) => {
          if (!open) setTesting(null);
        }}
        server={testing}
      />
      <CallToolDialog
        open={Boolean(callingTool)}
        onOpenChange={(open) => {
          if (!open) setCallingTool(null);
        }}
        server={callingTool}
      />
      <DeleteMcpDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        server={deleting}
      />
    </>
  );
}
