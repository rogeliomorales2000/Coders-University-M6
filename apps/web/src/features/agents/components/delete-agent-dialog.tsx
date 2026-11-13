import { Loader2 } from "lucide-react";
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
import { useDeleteAgent } from "../api/agents.queries";
import { apiErrorMessage } from "../lib/error-mapping";

interface DeleteAgentDialogProps {
  agent: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function DeleteAgentDialog({
  agent,
  open,
  onOpenChange,
  onDeleted,
}: DeleteAgentDialogProps) {
  const deleteAgent = useDeleteAgent();

  if (!agent) return null;

  function handleDelete() {
    if (!agent) return;

    deleteAgent.mutate(agent.id, {
      onSuccess: () => {
        toast.success("Agente excluído.");
        onOpenChange(false);
        onDeleted?.();
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {agent.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação é permanente. O agente e todas as suas versões de
            configuração serão removidos e não poderão ser recuperados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteAgent.isPending}>
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteAgent.isPending}
          >
            {deleteAgent.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Excluir definitivamente
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
