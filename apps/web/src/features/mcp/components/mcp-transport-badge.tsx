import { Badge } from "@/components/ui/badge";
import type { McpTransport } from "../api/types";

const LABELS: Record<McpTransport, string> = {
  SSE: "SSE",
  STREAMABLE_HTTP: "HTTP",
};

export function McpTransportBadge({ transport }: { transport: McpTransport }) {
  return (
    <Badge variant="outline" className="font-mono text-[11px]">
      {LABELS[transport]}
    </Badge>
  );
}
