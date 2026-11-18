import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Copy,
  Layers,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiErrorMessage } from "../lib/error-mapping";
import type { AgentSummary } from "../api/types";
import { useUpdateAgent } from "../api/agents.queries";

interface AgentActionsMenuProps {
  agent: AgentSummary;
  onEdit?: () => void;
  onNewVersion?: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function AgentActionsMenu({
  agent,
  onEdit,
  onNewVersion,
  onDuplicate,
  onDelete,
}: AgentActionsMenuProps) {
  const updateAgent = useUpdateAgent();
  const navigate = useNavigate();
  const [pauseOpen, setPauseOpen] = useState(false);

  function applyStatus(status: "ACTIVE" | "INACTIVE") {
    updateAgent.mutate(
      { id: agent.id, input: { status } },
      {
        onSuccess: () => {
          toast.success(
            status === "ACTIVE"
              ? "Agente reativado."
              : "Agente pausado. A configuração e o histórico foram preservados.",
          );
        },
        onError: (error) => {
          toast.error(apiErrorMessage(error));
        },
      },
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Ações de ${agent.name}`}
            onClick={(event) => event.stopPropagation()}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            onSelect={() => navigate(`/agents/${agent.id}?tab=chat&start=1`)}
          >
            <MessageSquare aria-hidden="true" />
            Conversar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {onEdit ? (
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil aria-hidden="true" />
              Editar dados
            </DropdownMenuItem>
          ) : null}
          {onNewVersion ? (
            <DropdownMenuItem onSelect={onNewVersion}>
              <Layers aria-hidden="true" />
              Nova versão
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={onDuplicate}>
            <Copy aria-hidden="true" />
            Duplicar agente
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {agent.status === "ACTIVE" ? (
            <DropdownMenuItem
              onSelect={() => setPauseOpen(true)}
              disabled={updateAgent.isPending}
            >
              <PowerOff aria-hidden="true" />
              Pausar agente
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onSelect={() => applyStatus("ACTIVE")}
              disabled={updateAgent.isPending}
            >
              <Power aria-hidden="true" />
              Reativar agente
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 aria-hidden="true" />
            Excluir agente
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={pauseOpen} onOpenChange={setPauseOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pausar {agent.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              O agente fica inativo, mas a configuração ativa e todo o histórico
              de versões são preservados. Você pode reativá-lo a qualquer
              momento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => applyStatus("INACTIVE")}
              disabled={updateAgent.isPending}
            >
              Pausar agente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

