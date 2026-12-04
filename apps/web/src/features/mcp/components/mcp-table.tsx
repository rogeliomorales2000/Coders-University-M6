import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { McpServer } from "../api/types";
import { McpActionsMenu } from "./mcp-actions-menu";
import { McpTransportBadge } from "./mcp-transport-badge";

interface McpTableProps {
  servers: McpServer[];
  onEdit: (server: McpServer) => void;
  onTest: (server: McpServer) => void;
  onCallTool: (server: McpServer) => void;
  onDelete: (server: McpServer) => void;
}

export function McpTable({
  servers,
  onEdit,
  onTest,
  onCallTool,
  onDelete,
}: McpTableProps) {
  return (
    <Table>
      <TableCaption className="sr-only">
        Lista de servidores MCP cadastrados
      </TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-[34%] pl-4">Servidor</TableHead>
          <TableHead className="w-24">Transporte</TableHead>
          <TableHead className="w-32">URL</TableHead>
          <TableHead className="w-28">Credenciais</TableHead>
          <TableHead className="w-32">Atualizado</TableHead>
          <TableHead className="w-12 pr-4 text-right">
            <span className="sr-only">Ações</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {servers.map((server) => (
          <TableRow key={server.id} className="h-12">
            <TableCell className="max-w-0 pl-4">
              <span className="block truncate text-[13px] font-medium text-foreground">
                {server.name}
              </span>
              <p
                className="truncate text-[11px] text-muted-foreground"
                title={server.description ?? undefined}
              >
                {server.description ?? "Sem descrição"}
              </p>
            </TableCell>
            <TableCell>
              <McpTransportBadge transport={server.transport} />
            </TableCell>
            <TableCell className="max-w-40">
              <span
                className="block truncate font-mono text-[11px] text-muted-foreground"
                title={server.url}
              >
                {server.url}
              </span>
            </TableCell>
            <TableCell>
              <span className="text-[12px] text-muted-foreground">
                {server.hasCredentials ? "Cadastradas" : "Nenhuma"}
              </span>
            </TableCell>
            <TableCell>
              <time
                dateTime={server.updatedAt}
                title={formatDateTime(server.updatedAt)}
                className="text-[12px] whitespace-nowrap text-muted-foreground"
              >
                {formatRelativeTime(server.updatedAt)}
              </time>
            </TableCell>
            <TableCell className="pr-2 text-right">
              <McpActionsMenu
                server={server}
                onEdit={() => onEdit(server)}
                onTest={() => onTest(server)}
                onCallTool={() => onCallTool(server)}
                onDelete={() => onDelete(server)}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
