import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgent, useDuplicateAgent } from "../api/agents.queries";
import { apiErrorMessage, mapApiError } from "../lib/error-mapping";

const duplicateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe um nome para a cópia.")
    .max(120, "O nome deve ter até 120 caracteres."),
});

type DuplicateValues = z.infer<typeof duplicateSchema>;

interface DuplicateAgentDialogProps {
  agentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DuplicateAgentDialog({
  agentId,
  open,
  onOpenChange,
}: DuplicateAgentDialogProps) {
  const navigate = useNavigate();
  const agentQuery = useAgent(agentId ?? undefined, open);
  const duplicateAgent = useDuplicateAgent();
  const form = useForm<DuplicateValues>({
    resolver: zodResolver(duplicateSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    if (open && agentQuery.data) {
      form.reset({ name: `${agentQuery.data.name} (cópia)` });
    }
  }, [open, agentQuery.data, form]);

  async function onSubmit(values: DuplicateValues) {
    if (!agentQuery.data) return;

    try {
      const created = await duplicateAgent.mutateAsync({
        agent: agentQuery.data,
        name: values.name,
      });
      toast.success("Agente duplicado.");
      onOpenChange(false);
      void navigate(`/agents/${created.id}`);
    } catch (error) {
      const mapped = mapApiError(error, "");
      if (mapped.fieldErrors.name) {
        form.setError("name", { message: mapped.fieldErrors.name });
      }
      if (mapped.formError) toast.error(mapped.formError);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Duplicar agente</DialogTitle>
          <DialogDescription>
            Uma cópia recebe a descrição, as instruções e a configuração ativa
            do agente original. O histórico de versões não é copiado.
          </DialogDescription>
        </DialogHeader>

        {agentQuery.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : agentQuery.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {apiErrorMessage(agentQuery.error)}
          </p>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Field
              data-invalid={form.formState.errors.name ? "true" : undefined}
            >
              <FieldLabel htmlFor="duplicate-name">Nome da cópia</FieldLabel>
              <Input
                id="duplicate-name"
                autoFocus
                aria-invalid={Boolean(form.formState.errors.name)}
                {...form.register("name")}
              />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>

            <p className="text-xs text-muted-foreground">
              Configuração copiada: versão{" "}
              {agentQuery.data?.activeConfig
                ? `v${agentQuery.data.activeConfig.version}`
                : "padrão (manual, UTC)"}
              .
            </p>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={duplicateAgent.isPending}>
                {duplicateAgent.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                Duplicar agente
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
