import { apiRequest } from "@/lib/api-client";
import type { TelemetrySnapshotResult } from "./types";

export async function getTelemetrySnapshot(): Promise<TelemetrySnapshotResult> {
  return apiRequest<TelemetrySnapshotResult>("/agents/telemetry/snapshot", {
    method: "GET",
  });
}
