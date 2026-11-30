import { useState } from "react";
import { Database } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useRagIngestText } from "@/features/rag/hooks/use-rag-ingest-text";
import { useRagIngestFiles } from "@/features/rag/hooks/use-rag-ingest-files";

export function RagPage() {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const ingestText = useRagIngestText();
  const ingestFiles = useRagIngestFiles();

  async function handleSubmitText(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    try {
      const res = await ingestText.mutateAsync({
        text,
        title: title || undefined,
      });
      setStatus(`Sucesso: ${res.chunksCount ?? 0} chunk(s) criado(s).`);
      setText("");
    } catch (err: unknown) {
      setStatus(err instanceof Error ? err.message : "Erro desconhecido");
    }
  }

  async function handleSubmitFiles(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement | null;
    const files = input?.files;
    if (!files || files.length === 0) {
      setStatus("Selecione ao menos um arquivo.");
      return;
    }
    setStatus(null);
    try {
      const res = await ingestFiles.mutateAsync(Array.from(files));
      const results = res.results ?? [];
      const ok = results.filter((r) => r.status === "COMPLETED").length;
      const fail = results.filter((r) => r.status === "FAILED").length;
      setStatus(`Concluído: ${ok} sucesso(s), ${fail} falha(s).`);
      form.reset();
    } catch (err: unknown) {
      setStatus(err instanceof Error ? err.message : "Erro desconhecido");
    }
  }

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex items-center gap-3">
        <Database className="size-6 text-primary" aria-hidden="true" />
        <div>
          <h1 className="font-display text-2xl">RAG — Base de conhecimento</h1>
          <p className="text-sm text-muted-foreground">
            Ingestão de texto e arquivos para busca no chat (global).
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Colar texto</CardTitle>
            <CardDescription>
              Cole o conteúdo que deseja indexar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitText} className="space-y-4">
              <div>
                <label className="text-sm font-medium">Título (opcional)</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Manual do produto"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Texto</label>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={8}
                  placeholder="Cole o texto aqui..."
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={ingestText.isPending || !text.trim()}
              >
                {ingestText.isPending ? "Enviando..." : "Ingerir texto"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Enviar arquivos</CardTitle>
            <CardDescription>
              Formatos: .md, .txt, .pdf, .doc, .docx (até 10 arquivos).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitFiles} className="space-y-4">
              <Input
                type="file"
                name="files"
                multiple
                accept=".md,.txt,.pdf,.doc,.docx"
              />
              <Button type="submit" disabled={ingestFiles.isPending}>
                {ingestFiles.isPending ? "Enviando..." : "Ingerir arquivos"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {status && (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">
          {status}
        </div>
      )}
    </div>
  );
}
