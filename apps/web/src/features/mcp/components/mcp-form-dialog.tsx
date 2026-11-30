import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { McpServer } from "../api/types";
import { useCreateMcpServer, useUpdateMcpServer } from "../api/mcp.queries";
import {
  createMcpFormDefaults,
  mcpFormSchema,
  mcpServerToFormValues,
  toCreateMcpInput,
  toUpdateMcpInput,
  type McpFormValues,
} from "../lib/mcp-form-schema";
import { apiErrorMessage, mcpFieldErrors } from "../lib/error-mapping";

interface McpFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: McpServer | null;
}

export function McpFormDialog({
  open,
  onOpenChange,
  server,
}: McpFormDialogProps) {
  const createServer = useCreateMcpServer();
  const updateServer = useUpdateMcpServer();
  const isEdit = Boolean(server);

  const form = useForm<McpFormValues>({
    resolver: zodResolver(mcpFormSchema),
    defaultValues: server
      ? mcpServerToFormValues(server)
      : createMcpFormDefaults(),
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      server ? mcpServerToFormValues(server) : createMcpFormDefaults(),
    );
  }, [open, server, form]);

  const pending = createServer.isPending || updateServer.isPending;

  function showApiError(error: unknown) {
    for (const [field, message] of Object.entries(mcpFieldErrors(error))) {
      form.setError(field as keyof McpFormValues, { message });
    }
    toast.error(apiErrorMessage(error));
  }

  async function onSubmit(values: McpFormValues) {
    try {
      if (server) {
        await updateServer.mutateAsync({
          id: server.id,
          input: toUpdateMcpInput(values, server),
        });
        toast.success("Servidor MCP atualizado.");
      } else {
        await createServer.mutateAsync(toCreateMcpInput(values));
        toast.success("Servidor MCP cadastrado.");
      }
      onOpenChange(false);
    } catch (error) {
      showApiError(error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Editar servidor MCP" : "Novo servidor MCP"}
          </DialogTitle>
          <DialogDescription>
            Configure um servidor remoto e teste a conexão para listar as
            ferramentas expostas.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup>
            <Field data-invalid={Boolean(form.formState.errors.name)}>
              <FieldLabel htmlFor="mcp-name">Nome</FieldLabel>
              <Input
                id="mcp-name"
                autoComplete="off"
                aria-invalid={Boolean(form.formState.errors.name)}
                {...form.register("name")}
              />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.description)}>
              <FieldLabel htmlFor="mcp-description">Descrição</FieldLabel>
              <Textarea
                id="mcp-description"
                rows={2}
                aria-invalid={Boolean(form.formState.errors.description)}
                {...form.register("description")}
              />
              <FieldError errors={[form.formState.errors.description]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="mcp-transport">Transporte</FieldLabel>
                <Select
                  value={form.watch("transport")}
                  onValueChange={(value) =>
                    form.setValue(
                      "transport",
                      value as McpFormValues["transport"],
                      {
                        shouldDirty: true,
                      },
                    )
                  }
                >
                  <SelectTrigger id="mcp-transport" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STREAMABLE_HTTP">HTTP</SelectItem>
                    <SelectItem value="SSE">SSE</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field data-invalid={Boolean(form.formState.errors.url)}>
                <FieldLabel htmlFor="mcp-url">URL</FieldLabel>
                <Input
                  id="mcp-url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://mcp.example.com/mcp"
                  aria-invalid={Boolean(form.formState.errors.url)}
                  {...form.register("url")}
                />
                <FieldError errors={[form.formState.errors.url]} />
              </Field>
            </div>

            <Field
              data-invalid={Boolean(form.formState.errors.authorizationToken)}
            >
              <FieldLabel htmlFor="mcp-token">Token de autorização</FieldLabel>
              <Input
                id="mcp-token"
                type="password"
                autoComplete="off"
                placeholder={server?.hasCredentials ? "****" : "Opcional"}
                aria-invalid={Boolean(form.formState.errors.authorizationToken)}
                {...form.register("authorizationToken")}
              />
              <FieldDescription>
                {server?.hasCredentials
                  ? "Deixe **** para manter o token atual. Apague para remover."
                  : "Enviado como Bearer. Nunca é exibido novamente."}
              </FieldDescription>
              <FieldError errors={[form.formState.errors.authorizationToken]} />
            </Field>

            <Field data-invalid={Boolean(form.formState.errors.headersJson)}>
              <FieldLabel htmlFor="mcp-headers">
                Cabeçalhos extras (JSON)
              </FieldLabel>
              <Textarea
                id="mcp-headers"
                rows={3}
                className="font-mono text-[12px]"
                placeholder="Chave e valor em texto"
                aria-invalid={Boolean(form.formState.errors.headersJson)}
                {...form.register("headersJson")}
              />
              <FieldDescription>
                Exemplo: X-Project com valor my-project.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.headersJson]} />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : null}
              {isEdit ? "Salvar alterações" : "Cadastrar servidor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
