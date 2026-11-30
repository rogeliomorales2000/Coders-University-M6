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
import { useDeleteMcpServer } from "../api/mcp.queries";
import { apiErrorMessage } from "../lib/error-mapping";

interface DeleteMcpDialogProps {
  server: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteMcpDialog({
  server,
  open,
  onOpenChange,
}: DeleteMcpDialogProps) {
  const deleteServer = useDeleteMcpServer();

  if (!server) return null;

  function handleDelete() {
    if (!server) return;

    deleteServer.mutate(server.id, {
      onSuccess: () => {
        toast.success("Servidor MCP excluído.");
        onOpenChange(false);
      },
      onError: (error) => toast.error(apiErrorMessage(error)),
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {server.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            A configuração e as credenciais cifradas serão removidas. Esta ação
            não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteServer.isPending}>
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteServer.isPending}
          >
            {deleteServer.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Excluir definitivamente
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
