import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import type { Server, WebSocket } from 'ws';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import type { IncomingMessage } from 'http';

@WebSocketGateway({
  path: '/ws/telemetry',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class TelemetryGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(TelemetryGateway.name);
  // Map of agentId -> Set of sockets
  private readonly clientsByAgent = new Map<string, Set<WebSocket>>();
  private readonly allClients = new Set<WebSocket>();

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: WebSocket, request: IncomingMessage) {
    try {
      const cookieHeader = request.headers.cookie ?? '';
      const cookies = parseCookies(cookieHeader);
      const cookieName = process.env.AUTH_COOKIE_NAME || 'auth_token';
      const token = cookies[cookieName];
      if (!token) {
        client.close(4401, 'Unauthorized');
        return;
      }
      this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET || 'dev-secret-change-me',
      });
      this.allClients.add(client);
      this.logger.debug('WS client connected');
    } catch {
      try {
        client.close(4401, 'Unauthorized');
      } catch {
        // ignore
      }
    }
  }

  handleDisconnect(client: WebSocket) {
    this.allClients.delete(client);
    for (const [agentId, set] of this.clientsByAgent.entries()) {
      set.delete(client);
      if (set.size === 0) this.clientsByAgent.delete(agentId);
    }
  }

  broadcast(agentId: string, payload: unknown) {
    const message = JSON.stringify(payload);
    // broadcast to all clients (simpler for v1); could filter by subscription
    for (const client of this.allClients) {
      if (client.readyState === 1) {
        try {
          client.send(message);
        } catch {
          // ignore
        }
      }
    }
  }
}

function parseCookies(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}
