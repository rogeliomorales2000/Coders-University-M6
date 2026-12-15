import { Suspense, lazy, useMemo, useState } from "react";
import { Bot, Database, PlugZap, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { PageHeader } from "@/components/app-shell/page-header";
import { Button } from "@/components/ui/button";
import { Fallback2D } from "@/features/telemetry-3d/ui/fallback-2d";
import { SelectionPanel } from "@/features/telemetry-3d/ui/selection-panel";
import { useEcosystemScene } from "@/features/telemetry-3d/model/use-ecosystem-scene";
import type { SceneNode } from "@/features/telemetry-3d/api/types";

const EcosystemScene = lazy(() =>
  import("@/features/telemetry-3d/ui/scene-3d").then((m) => ({
    default: m.EcosystemScene,
  })),
);

function canUseWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

const LEGEND = [
  { kind: "agent" as const, label: "Agentes", icon: Bot, color: "bg-cyan-400" },
  {
    kind: "mcp" as const,
    label: "MCPs",
    icon: PlugZap,
    color: "bg-violet-400",
  },
  {
    kind: "rag" as const,
    label: "RAG",
    icon: Database,
    color: "bg-emerald-400",
  },
];

export function Agents3DPage() {
  const [selected, setSelected] = useState<SceneNode | null>(null);
  const webgl = useMemo(() => canUseWebGL(), []);
  const scene = useEcosystemScene(true);

  const handleSelect = (node: SceneNode | null) => {
    setSelected(node);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Visualização"
        title="Ecossistema 3D"
        description="Visão espacial em tempo real dos agentes, servidores MCP e documentos RAG da plataforma."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={scene.refetchAll}
            disabled={scene.isLoading}
          >
            <RefreshCw
              className={scene.isLoading ? "size-4 animate-spin" : "size-4"}
            />
            Atualizar
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border/60 bg-card/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          {LEGEND.map((item) => {
            const Icon = item.icon;
            const count =
              scene.counts[`${item.kind}s` as keyof typeof scene.counts];
            return (
              <div
                key={item.kind}
                className="flex items-center gap-2 text-xs text-muted-foreground"
              >
                <span
                  className={`inline-block size-2.5 rounded-full ${item.color}`}
                  aria-hidden="true"
                />
                <Icon className="size-3.5" aria-hidden="true" />
                <span className="font-medium text-foreground/90">
                  {item.label}
                </span>
                <span className="font-mono text-[11px]">({count})</span>
              </div>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs">
          {scene.telemetryConnected ? (
            <>
              <Wifi className="size-3.5 text-emerald-400" aria-hidden="true" />
              <span className="text-emerald-300">Telemetria ao vivo</span>
            </>
          ) : (
            <>
              <WifiOff
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="text-muted-foreground">Telemetria offline</span>
            </>
          )}
        </div>
      </div>

      {scene.isError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          Falha ao carregar dados do ecossistema. {scene.errorMessage ?? ""}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-[min(70dvh,720px)] min-h-[420px]">
          {webgl ? (
            <Suspense
              fallback={
                <div className="grid h-full place-items-center rounded-lg border border-border/60 bg-[#070a12] font-mono text-sm text-muted-foreground">
                  Carregando cena 3D...
                </div>
              }
            >
              <EcosystemScene
                nodes={scene.nodes}
                selectedId={selected?.id ?? null}
                onSelect={handleSelect}
              />
            </Suspense>
          ) : (
            <Fallback2D
              nodes={scene.nodes}
              selectedId={selected?.id ?? null}
              onSelect={(node) => handleSelect(node)}
            />
          )}
        </div>

        <div className="min-h-[220px]">
          {selected ? (
            <SelectionPanel node={selected} onClose={() => setSelected(null)} />
          ) : (
            <div className="flex h-full flex-col justify-center rounded-lg border border-dashed border-border/60 bg-card/20 p-5 text-sm text-muted-foreground">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-foreground/80">
                Nenhum item selecionado
              </p>
              <p className="mt-2 leading-relaxed">
                Clique em um nó da cena para ver detalhes do agente, MCP ou
                documento RAG.
              </p>
              <ul className="mt-4 space-y-1 text-xs">
                <li>
                  <span className="text-cyan-300">Esfera</span> = agente
                </li>
                <li>
                  <span className="text-violet-300">Cubo</span> = MCP
                </li>
                <li>
                  <span className="text-emerald-300">Octaedro</span> = documento
                  RAG
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
