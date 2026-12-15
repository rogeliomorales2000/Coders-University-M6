import {
  Bot,
  PlugZap,
  Database,
  KeyRound,
  MessageSquare,
  Orbit,
} from "lucide-react";
import { Link, NavLink } from "react-router";
import { cn } from "@/lib/utils";
import { ModeBadge } from "./mode-badge";

interface SidebarProps {
  className?: string;
  onNavigate?: () => void;
}

export function Sidebar({ className, onNavigate }: SidebarProps) {
  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar",
        className,
      )}
    >
      <div className="px-5 pt-6 pb-5">
        <Link
          to="/agents"
          onClick={onNavigate}
          className="group inline-flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className="grid size-9 shrink-0 place-items-center rounded-md border border-primary/45 bg-primary/10 font-heading text-[19px] leading-none text-primary"
            aria-hidden="true"
          >
            AS
          </span>
          <span className="min-w-0">
            <span className="block font-display text-[22px] leading-none tracking-tight text-foreground">
              Agents
            </span>
            <span className="mt-0.5 block font-mono text-[11px] leading-none text-muted-foreground">
              Studio
            </span>
          </span>
        </Link>
      </div>

      <div className="px-3">
        <p className="technical-label mb-2 px-2">Navegação</p>
        <nav aria-label="Navegação principal" className="space-y-1">
          <NavLink
            to="/chat"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <MessageSquare className="size-4 text-primary" aria-hidden="true" />
            Chat
          </NavLink>
          <NavLink
            to="/agents"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <Bot className="size-4 text-primary" aria-hidden="true" />
            Agentes
          </NavLink>
          <NavLink
            to="/mcp"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <PlugZap className="size-4 text-primary" aria-hidden="true" />
            MCP
          </NavLink>
          <NavLink
            to="/rag"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <Database className="size-4 text-primary" aria-hidden="true" />
            RAG
          </NavLink>
          <NavLink
            to="/agents/3d"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <Orbit className="size-4 text-primary" aria-hidden="true" />
            Ecossistema 3D
          </NavLink>
          <NavLink
            to="/api-keys"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex h-10 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                  : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
              )
            }
          >
            <KeyRound className="size-4 text-primary" aria-hidden="true" />
            API Keys
          </NavLink>
        </nav>
      </div>

      <div className="mt-auto border-t border-sidebar-border p-4">
        <ModeBadge />
        <p className="mt-2 px-0.5 text-[11px] leading-snug text-muted-foreground">
          {`Console interno de gestão de agentes.`}
        </p>
      </div>
    </aside>
  );
}
