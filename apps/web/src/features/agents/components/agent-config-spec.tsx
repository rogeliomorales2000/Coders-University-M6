import type { ReactNode } from "react";
import {
  formatDate,
  formatDateTime,
  formatJson,
  formatTemperature,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgentConfig } from "../api/types";
import { AgentTriggerBadge } from "./agent-trigger-badge";

function SpecItem({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("min-w-0 border-t border-border/70 px-4 py-3", className)}
    >
      <dt className="technical-label">{label}</dt>
      <dd className="mt-1 break-words text-[13px] text-foreground">
        {children}
      </dd>
    </div>
  );
}

interface AgentConfigSpecProps {
  config: AgentConfig;
  detailed?: boolean;
  className?: string;
}

export function AgentConfigSpec({
  config,
  detailed = false,
  className,
}: AgentConfigSpecProps) {
  return (
    <div className={cn("overflow-hidden rounded-lg border bg-card", className)}>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <SpecItem label="Versão">
          <span className="font-mono">v{config.version}</span>
          {config.isActive ? (
            <span className="ml-2 text-[11px] text-primary">ativa</span>
          ) : null}
        </SpecItem>
        <SpecItem label="Gatilho">
          <AgentTriggerBadge
            triggerType={config.triggerType}
            cronExpression={config.cronExpression}
            showCron
          />
        </SpecItem>
        <SpecItem label="Fuso horário">
          <span className="font-mono text-[12px]">{config.timezone}</span>
        </SpecItem>
        <SpecItem label="Modelo">
          <span className="font-mono text-[12px]">{config.model ?? "—"}</span>
        </SpecItem>
        <SpecItem label="Temperatura">
          <span className="tabular-nums">
            {formatTemperature(config.temperature)}
          </span>
        </SpecItem>
        <SpecItem label="Máx. tokens">
          <span className="tabular-nums">
            {config.maxTokens === null
              ? "—"
              : config.maxTokens.toLocaleString("pt-BR")}
          </span>
        </SpecItem>
        <SpecItem label="Aprovação">
          <span
            className={
              config.requireApproval ? "text-primary" : "text-muted-foreground"
            }
          >
            {config.requireApproval ? "Obrigatória" : "Desativada"}
          </span>
        </SpecItem>
        <SpecItem label="Criada em">
          <time
            dateTime={config.createdAt}
            title={formatDateTime(config.createdAt)}
          >
            {formatDate(config.createdAt)}
          </time>
        </SpecItem>
        <SpecItem label="Atualizada em">
          <time
            dateTime={config.updatedAt}
            title={formatDateTime(config.updatedAt)}
          >
            {formatDate(config.updatedAt)}
          </time>
        </SpecItem>
      </dl>

      {detailed ? (
        <div className="border-t border-border/70 px-4 py-3">
          <p className="technical-label mb-2">Settings (JSON)</p>
          <pre className="max-h-72 overflow-auto rounded-md border border-border/70 bg-background/70 p-3 font-mono text-[12px] leading-relaxed text-muted-foreground">
            {config.settings === null ? "null" : formatJson(config.settings)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
