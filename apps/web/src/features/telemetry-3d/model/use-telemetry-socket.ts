import { useEffect, useRef, useState } from "react";
import type { TelemetryState, TelemetryWsMessage } from "../api/types";

function buildWsUrl(): string {
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (apiUrl && apiUrl.length > 0 && !apiUrl.startsWith("/")) {
    try {
      const u = new URL(apiUrl);
      u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
      u.pathname = "/ws/telemetry";
      u.search = "";
      return u.toString();
    } catch {
      // fall through to same-origin
    }
  }
  // same-origin (or relative apiUrl like /api)
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/telemetry`;
}

export function useTelemetrySocket(
  onEvent: (agentId: string, stateAfter: TelemetryState) => void,
  enabled: boolean,
) {
  const [connected, setConnected] = useState(false);
  const retryRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;

    function connect() {
      if (stopped) return;
      const url = buildWsUrl();
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        retryRef.current = 0;
        setConnected(true);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as TelemetryWsMessage;
          if (
            msg.type === "telemetry.event" &&
            typeof msg.agentId === "string"
          ) {
            onEvent(msg.agentId, msg.stateAfter as TelemetryState);
          }
        } catch {
          // ignore
        }
      };
      ws.onerror = () => {
        // will close
      };
      ws.onclose = (ev) => {
        setConnected(false);
        if (stopped) return;
        // 4401 means unauthorized — don't spam reconnect
        if (ev.code === 4401) {
          retryRef.current = 99;
          return;
        }
        const delay = Math.min(1000 * Math.pow(2, retryRef.current), 15000);
        retryRef.current += 1;
        timerRef.current = window.setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      stopped = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    };
  }, [enabled, onEvent]);

  return { connected };
}
