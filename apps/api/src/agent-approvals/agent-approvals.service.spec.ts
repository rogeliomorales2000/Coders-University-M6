import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CredentialCipher } from '../mcp/domain/credential-cipher.js';
import type { McpClientPort } from '../mcp/domain/mcp-client.js';
import type { McpServerRepository } from '../mcp/domain/mcp-server.repository.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { WebSearchService } from '../web-search/web-search.service.js';
import { AgentApprovalsService } from './agent-approvals.service.js';
import { DelegationExecutorRegistry } from './delegation-executor.registry.js';

type ApprovalRecord = {
  id: string;
  conversationId: string;
  agentId: string;
  messageId: string | null;
  type: 'MCP_TOOL_CALL' | 'INTERNAL_TOOL' | 'AGENT_DELEGATION';
  payload: Record<string, unknown>;
  status:
    'PENDING' | 'APPROVED' | 'DENIED' | 'EXECUTED' | 'FAILED' | 'CANCELED';
  requestedAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  result: unknown;
  errorMessage: string | null;
  durationMs: number | null;
};

function approval(overrides: Partial<ApprovalRecord> = {}): ApprovalRecord {
  return {
    id: 'approval-1',
    conversationId: 'conversation-1',
    agentId: 'agent-1',
    messageId: null,
    type: 'MCP_TOOL_CALL',
    payload: { serverId: 'server-1', toolName: 'search', args: { q: 'x' } },
    status: 'PENDING',
    requestedAt: new Date('2026-11-30T12:00:00.000Z'),
    decidedAt: null,
    decidedBy: null,
    result: null,
    errorMessage: null,
    durationMs: null,
    ...overrides,
  };
}

function createHarness() {
  const conversationFindFirst = vi.fn();
  const create = vi.fn();
  const findMany = vi.fn();
  const findUnique = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const update = vi.fn();
  const updateMany = vi.fn();

  const prisma = {
    conversation: { findFirst: conversationFindFirst },
    agentActionApprovalRequest: {
      create,
      findMany,
      findUnique,
      findUniqueOrThrow,
      update,
      updateMany,
    },
  } as unknown as PrismaService;

  const mcpFindByIdWithCredentials = vi.fn();
  const mcpServerRepository = {
    findByIdWithCredentials: mcpFindByIdWithCredentials,
  } as unknown as McpServerRepository;
  const mcpCallTool = vi.fn();
  const mcpClient = {
    listTools: vi.fn(),
    callTool: mcpCallTool,
  } as unknown as McpClientPort;
  const credentialCipher = {
    encrypt: vi.fn(),
    decrypt: vi.fn(),
  } as unknown as CredentialCipher;
  const webSearch = vi.fn();
  const webSearchService = {
    search: webSearch,
  } as unknown as WebSearchService;
  const delegationRegistry = new DelegationExecutorRegistry();

  const service = new AgentApprovalsService(
    prisma,
    mcpServerRepository,
    mcpClient,
    credentialCipher,
    webSearchService,
    delegationRegistry,
  );

  return {
    service,
    delegationRegistry,
    conversationFindFirst,
    create,
    findMany,
    findUnique,
    findUniqueOrThrow,
    update,
    updateMany,
    mcpServerRepository,
    mcpFindByIdWithCredentials,
    mcpClient,
    mcpCallTool,
    credentialCipher,
    webSearchService,
    webSearch,
  };
}

describe('AgentApprovalsService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('propose', () => {
    it('cria solicitação pendente quando a conversa pertence ao agente', async () => {
      const h = createHarness();
      h.conversationFindFirst.mockResolvedValue({ id: 'conversation-1' });
      h.create.mockResolvedValue(
        approval({
          type: 'INTERNAL_TOOL',
          payload: { tool: 'web_search_google' },
        }),
      );

      const created = await h.service.propose({
        conversationId: 'conversation-1',
        agentId: 'agent-1',
        type: 'INTERNAL_TOOL',
        payload: { tool: 'web_search_google', query: 'turborepo' },
      });

      expect(h.conversationFindFirst).toHaveBeenCalledWith({
        where: { id: 'conversation-1', agentId: 'agent-1' },
      });
      expect(h.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          conversationId: 'conversation-1',
          agentId: 'agent-1',
          type: 'INTERNAL_TOOL',
          status: 'PENDING',
        }),
      });
      expect(created.status).toBe('PENDING');
    });

    it('rejeita conversa de outro agente', async () => {
      const h = createHarness();
      h.conversationFindFirst.mockResolvedValue(null);

      await expect(
        h.service.propose({
          conversationId: 'conversation-1',
          agentId: 'agent-2',
          type: 'INTERNAL_TOOL',
          payload: { tool: 'web_search_google', query: 'x' },
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(h.create).not.toHaveBeenCalled();
    });

    it('rejeita payload acima do limite', async () => {
      const h = createHarness();
      h.conversationFindFirst.mockResolvedValue({ id: 'conversation-1' });

      await expect(
        h.service.propose({
          conversationId: 'conversation-1',
          agentId: 'agent-1',
          type: 'MCP_TOOL_CALL',
          payload: {
            serverId: 'server-1',
            toolName: 'search',
            args: { data: 'x'.repeat(17 * 1024) },
          },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(h.create).not.toHaveBeenCalled();
    });
  });

  it('lista apenas pendências da conversa', async () => {
    const h = createHarness();
    h.findMany.mockResolvedValue([approval()]);

    const pending = await h.service.listPending('conversation-1');

    expect(h.findMany).toHaveBeenCalledWith({
      where: { conversationId: 'conversation-1', status: 'PENDING' },
      orderBy: { requestedAt: 'asc' },
    });
    expect(pending).toHaveLength(1);
  });

  describe('approve', () => {
    it('executa chamada MCP aprovada e persiste resultado', async () => {
      const h = createHarness();
      const existing = approval();
      h.findUnique.mockResolvedValue(existing);
      h.updateMany.mockResolvedValue({ count: 1 });
      h.mcpFindByIdWithCredentials.mockResolvedValue({
        transport: 'HTTP',
        url: 'https://mcp.example.com',
        credentialsCiphertext: null,
      });
      h.mcpCallTool.mockResolvedValue({ content: 'ok' });
      h.update.mockImplementation(async ({ data }) => ({
        ...existing,
        ...data,
      }));

      const updated = await h.service.approve('approval-1');

      expect(h.updateMany).toHaveBeenCalledWith({
        where: { id: 'approval-1', status: 'PENDING' },
        data: expect.objectContaining({ status: 'APPROVED' }),
      });
      expect(h.mcpCallTool).toHaveBeenCalledWith(
        expect.objectContaining({ url: 'https://mcp.example.com' }),
        'search',
        { q: 'x' },
      );
      expect(updated.status).toBe('EXECUTED');
      expect(updated.result).toEqual({ content: 'ok' });
      expect(updated.durationMs).toEqual(expect.any(Number));
    });

    it('marca falha quando a execução lança erro', async () => {
      const h = createHarness();
      const existing = approval();
      h.findUnique.mockResolvedValue(existing);
      h.updateMany.mockResolvedValue({ count: 1 });
      h.mcpFindByIdWithCredentials.mockRejectedValue(new Error('mcp offline'));
      h.update.mockImplementation(async ({ data }) => ({
        ...existing,
        ...data,
      }));

      const updated = await h.service.approve('approval-1');

      expect(updated.status).toBe('FAILED');
      expect(updated.errorMessage).toContain('mcp offline');
    });

    it('executa busca web aprovada', async () => {
      const h = createHarness();
      const existing = approval({
        type: 'INTERNAL_TOOL',
        payload: { tool: 'web_search_google', query: 'turborepo', limit: 3 },
      });
      h.findUnique.mockResolvedValue(existing);
      h.updateMany.mockResolvedValue({ count: 1 });
      h.webSearch.mockResolvedValue({
        query: 'turborepo',
        results: [],
        source: 'google_scrape',
      });
      h.update.mockImplementation(async ({ data }) => ({
        ...existing,
        ...data,
      }));

      const updated = await h.service.approve('approval-1');

      expect(h.webSearch).toHaveBeenCalledWith('turborepo', 3);
      expect(updated.status).toBe('EXECUTED');
    });

    it('executa delegação aprovada via registry', async () => {
      const h = createHarness();
      const executor = vi.fn().mockResolvedValue({
        agentId: 'agent-2',
        agentName: 'Especialista',
        response: 'Resposta',
      });
      h.delegationRegistry.register(executor);
      const existing = approval({
        type: 'AGENT_DELEGATION',
        payload: {
          targetAgentId: 'agent-2',
          message: 'Analise',
          conversationId: 'conversation-1',
          agentId: 'agent-1',
          delegatorAgentId: 'agent-1',
          delegationDepth: 0,
          maxDelegationDepth: 2,
        },
      });
      h.findUnique.mockResolvedValue(existing);
      h.updateMany.mockResolvedValue({ count: 1 });
      h.update.mockImplementation(async ({ data }) => ({
        ...existing,
        ...data,
      }));

      const updated = await h.service.approve('approval-1');

      expect(executor).toHaveBeenCalledWith(existing.payload);
      expect(updated.status).toBe('EXECUTED');
      expect(updated.result).toEqual({
        agentId: 'agent-2',
        agentName: 'Especialista',
        response: 'Resposta',
      });
    });

    it('retorna conflito ao aprovar duas vezes', async () => {
      const h = createHarness();
      h.findUnique.mockResolvedValue(approval());
      h.updateMany.mockResolvedValue({ count: 0 });

      await expect(h.service.approve('approval-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(h.mcpCallTool).not.toHaveBeenCalled();
    });

    it('retorna conflito se já estiver resolvida', async () => {
      const h = createHarness();
      h.findUnique.mockResolvedValue(approval({ status: 'EXECUTED' }));

      await expect(h.service.approve('approval-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(h.updateMany).not.toHaveBeenCalled();
    });

    it('não aprova solicitação de outra conversa', async () => {
      const h = createHarness();
      h.findUnique.mockResolvedValue(approval());

      await expect(
        h.service.approve('approval-1', 'local-operator', 'conversation-2'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('deny', () => {
    it('marca como negada com motivo', async () => {
      const h = createHarness();
      const existing = approval();
      h.findUnique.mockResolvedValue(existing);
      h.updateMany.mockResolvedValue({ count: 1 });
      h.findUniqueOrThrow.mockResolvedValue(
        approval({ status: 'DENIED', errorMessage: 'Fora do escopo' }),
      );

      const denied = await h.service.deny(
        'approval-1',
        'local-operator',
        'Fora do escopo',
      );

      expect(h.updateMany).toHaveBeenCalledWith({
        where: { id: 'approval-1', status: 'PENDING' },
        data: expect.objectContaining({
          status: 'DENIED',
          errorMessage: 'Fora do escopo',
        }),
      });
      expect(denied.status).toBe('DENIED');
    });

    it('retorna conflito ao negar algo já resolvido', async () => {
      const h = createHarness();
      h.findUnique.mockResolvedValue(approval({ status: 'DENIED' }));

      await expect(h.service.deny('approval-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  it('sinaliza que automações exigem aprovação explícita', () => {
    const h = createHarness();

    expect(h.service.automationRequiresApproval(true)).toBe(true);
    expect(h.service.automationRequiresApproval(false)).toBe(false);
    expect(h.service.automationRequiresApproval(null)).toBe(false);
    expect(h.service.automationRequiresApproval(undefined)).toBe(false);
  });
});
