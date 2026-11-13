import { ArrowLeft, RefreshCw, TriangleAlert } from "lucide-react";
import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { Button } from "@/components/ui/button";
import { NotFoundPage } from "./not-found-page";

function errorMessage(error: unknown) {
  if (isRouteErrorResponse(error)) {
    if (Array.isArray(error.data)) {
      return error.data.filter((item) => typeof item === "string").join(" ");
    }
    if (typeof error.data === "string") return error.data;
    return error.statusText || "A rota não pôde ser carregada.";
  }

  if (error instanceof Error && error.message) return error.message;

  return "Ocorreu um erro inesperado ao carregar esta página.";
}

export function RouteErrorPage() {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  return (
    <div className="grid min-h-[70vh] place-items-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-lg border border-destructive/40 bg-destructive/10">
          <TriangleAlert
            className="size-5 text-destructive"
            aria-hidden="true"
          />
        </div>
        <h1 className="mt-4 font-display text-[32px] leading-tight">
          Algo deu errado
        </h1>
        <p className="mt-2 text-[13px] text-muted-foreground" role="alert">
          {errorMessage(error)}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button type="button" onClick={() => window.location.reload()}>
            <RefreshCw />
            Recarregar página
          </Button>
          <Button variant="outline" asChild>
            <Link to="/agents">
              <ArrowLeft />
              Voltar para agentes
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
