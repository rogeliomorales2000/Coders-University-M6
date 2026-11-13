import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { AgentConfig } from "../api/types";
import { AgentConfigSpec } from "./agent-config-spec";

interface AgentSpecSheetProps {
  config: AgentConfig | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AgentSpecSheet({
  config,
  open,
  onOpenChange,
}: AgentSpecSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {config ? `Versão ${config.version}` : "Detalhes da versão"}
          </SheetTitle>
          <SheetDescription>
            Ficha técnica imutável da configuração, incluindo o JSON de
            settings.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {config ? <AgentConfigSpec config={config} detailed /> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
