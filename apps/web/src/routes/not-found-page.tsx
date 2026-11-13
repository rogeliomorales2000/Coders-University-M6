import { ArrowLeft, SearchX } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";

interface NotFoundPageProps {
  title?: string;
  description?: string;
  backLabel?: string;
  backTo?: string;
}

export function NotFoundPage({
  title = "Página não encontrada",
  description = "O endereço acessado não existe ou o agente foi removido.",
  backLabel = "Voltar para agentes",
  backTo = "/agents",
}: NotFoundPageProps) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="max-w-md px-2 text-center">
        <p className="font-mono text-[11px] text-muted-foreground">404</p>
        <div className="mx-auto mt-3 grid size-12 place-items-center rounded-lg border border-border bg-card">
          <SearchX
            className="size-5 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <h1 className="mt-4 font-display text-[34px] leading-tight">{title}</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">{description}</p>
        <Button asChild className="mt-5">
          <Link to={backTo}>
            <ArrowLeft />
            {backLabel}
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function NotFoundRoute() {
  return <NotFoundPage />;
}
