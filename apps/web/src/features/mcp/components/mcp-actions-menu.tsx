import { MoreHorizontal, Pencil, Play, PlugZap, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { McpServer } from "../api/types";

interface McpActionsMenuProps {
  server: McpServer;
  onEdit: () => void;
  onTest: () => void;
  onCallTool: () => void;
  onDelete: () => void;
}

export function McpActionsMenu({
  server,
  onEdit,
  onTest,
  onCallTool,
  onDelete,
}: McpActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Ações de ${server.name}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden="true" />
          Editar
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onTest}>
          <PlugZap aria-hidden="true" />
          Testar conexão
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCallTool}>
          <Play aria-hidden="true" />
          Chamar tool
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 aria-hidden="true" />
          Excluir
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
