import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { AgentStatus, TriggerType } from "../api/types";

interface AgentFiltersProps {
  q: string;
  status?: AgentStatus;
  triggerType?: TriggerType;
  hasFilters: boolean;
  resultLabel: string;
  onQChange: (value: string) => void;
  onStatusChange: (value: AgentStatus | undefined) => void;
  onTriggerTypeChange: (value: TriggerType | undefined) => void;
  onClear: () => void;
}

const statusItems = [
  { value: "all", label: "Todos os status" },
  { value: "ACTIVE", label: "Ativos" },
  { value: "INACTIVE", label: "Inativos" },
];

const triggerItems = [
  { value: "all", label: "Todos os gatilhos" },
  { value: "MANUAL", label: "Manual" },
  { value: "CRON", label: "Cron" },
];

function StatusSelect({
  value,
  onChange,
  id,
}: {
  value?: AgentStatus;
  onChange: (value: AgentStatus | undefined) => void;
  id?: string;
}) {
  return (
    <Select
      value={value ?? "all"}
      onValueChange={(next) =>
        onChange(next === "all" ? undefined : (next as AgentStatus))
      }
    >
      <SelectTrigger
        id={id}
        aria-label="Filtrar por status"
        className="w-full sm:w-40"
      >
        <SelectValue placeholder="Status" />
      </SelectTrigger>
      <SelectContent>
        {statusItems.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function TriggerSelect({
  value,
  onChange,
  id,
}: {
  value?: TriggerType;
  onChange: (value: TriggerType | undefined) => void;
  id?: string;
}) {
  return (
    <Select
      value={value ?? "all"}
      onValueChange={(next) =>
        onChange(next === "all" ? undefined : (next as TriggerType))
      }
    >
      <SelectTrigger
        id={id}
        aria-label="Filtrar por gatilho"
        className="w-full sm:w-40"
      >
        <SelectValue placeholder="Gatilho" />
      </SelectTrigger>
      <SelectContent>
        {triggerItems.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AgentFilters({
  q,
  status,
  triggerType,
  hasFilters,
  resultLabel,
  onQChange,
  onStatusChange,
  onTriggerTypeChange,
  onClear,
}: AgentFiltersProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1 md:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={q}
            onChange={(event) => onQChange(event.target.value)}
            placeholder="Buscar por nome ou descrição"
            aria-label="Buscar agentes"
            className="h-9 pl-8"
          />
          {q ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              onClick={() => onQChange("")}
              aria-label="Limpar busca"
            >
              <X />
            </Button>
          ) : null}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <StatusSelect value={status} onChange={onStatusChange} />
          <TriggerSelect value={triggerType} onChange={onTriggerTypeChange} />
          {hasFilters ? (
            <Button type="button" variant="ghost" size="sm" onClick={onClear}>
              Limpar filtros
            </Button>
          ) : null}
        </div>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="md:hidden"
              aria-label="Abrir filtros"
            >
              <SlidersHorizontal />
              Filtros
              {status || triggerType ? (
                <span className="ml-1 rounded-full bg-primary px-1.5 font-mono text-[10px] text-primary-foreground">
                  {(status ? 1 : 0) + (triggerType ? 1 : 0)}
                </span>
              ) : null}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="gap-0">
            <SheetHeader>
              <SheetTitle>Filtrar agentes</SheetTitle>
              <SheetDescription>
                Combine status e gatilho para reduzir a lista.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="mobile-status">Status</Label>
                <StatusSelect
                  id="mobile-status"
                  value={status}
                  onChange={onStatusChange}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mobile-trigger">Gatilho</Label>
                <TriggerSelect
                  id="mobile-trigger"
                  value={triggerType}
                  onChange={onTriggerTypeChange}
                />
              </div>
            </div>
            <SheetFooter className="safe-bottom border-t border-border">
              <Button type="button" onClick={() => setSheetOpen(false)}>
                Aplicar filtros
              </Button>
              {hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClear();
                    setSheetOpen(false);
                  }}
                >
                  Limpar filtros
                </Button>
              ) : null}
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>

      <p className="mt-2 text-[12px] text-muted-foreground md:hidden">
        {resultLabel}
      </p>
    </div>
  );
}
