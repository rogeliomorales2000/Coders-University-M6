import { Clock3, MousePointerClick } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TriggerType } from "../api/types";

interface AgentTriggerBadgeProps {
  triggerType: TriggerType;
  cronExpression?: string | null;
  className?: string;
  showCron?: boolean;
}

export function AgentTriggerBadge({
  triggerType,
  cronExpression,
  className,
  showCron = false,
}: AgentTriggerBadgeProps) {
  const isCron = triggerType === "CRON";
  const Icon = isCron ? Clock3 : MousePointerClick;

  return (
    <span className={cn("inline-flex min-w-0 flex-col gap-0.5", className)}>
      <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground">
        <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
        {isCron ? "Cron" : "Manual"}
      </span>
      {showCron && isCron && cronExpression ? (
        <span className="truncate font-mono text-[11px] text-muted-foreground">
          {cronExpression}
        </span>
      ) : null}
    </span>
  );
}
