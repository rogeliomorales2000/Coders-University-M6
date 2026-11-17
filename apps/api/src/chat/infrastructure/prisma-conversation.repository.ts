import { Injectable } from '@nestjs/common';
import type {
  ChatMessage as PrismaChatMessage,
  Conversation as PrismaConversation,
} from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  ChatMessageRecord,
  ConversationRecord,
  ConversationSummaryRecord,
  ConversationWithMessages,
  CreateAssistantMessageData,
} from '../domain/chat.js';
import { ConversationNotFoundError } from '../domain/chat.errors.js';
import type { ConversationRepository } from '../domain/conversation.repository.js';

function mapConversation(conversation: PrismaConversation): ConversationRecord {
  return {
    id: conversation.id,
    agentId: conversation.agentId,
    title: conversation.title,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

function mapMessage(message: PrismaChatMessage): ChatMessageRecord {
  return {
    id: message.id,
    conversationId: message.conversationId,
    role: message.role,
    content: message.content,
    status: message.status,
    errorMessage: message.errorMessage,
    model: message.model,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}

@Injectable()
export class PrismaConversationRepository implements ConversationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    agentId: string,
    title: string | null,
  ): Promise<ConversationRecord> {
    const conversation = await this.prisma.conversation.create({
      data: { agentId, title },
    });

    return mapConversation(conversation);
  }

  async listByAgent(agentId: string): Promise<ConversationSummaryRecord[]> {
    const conversations = await this.prisma.conversation.findMany({
      where: { agentId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { content: true },
        },
      },
    });

    return conversations.map((conversation) => ({
      ...mapConversation(conversation),
      messageCount: conversation._count.messages,
      lastMessagePreview:
        conversation.messages[0]?.content
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 140) || null,
    }));
  }

  async findById(
    agentId: string,
    conversationId: string,
  ): Promise<ConversationWithMessages | null> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, agentId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!conversation) return null;

    return {
      ...mapConversation(conversation),
      messages: conversation.messages.map(mapMessage),
    };
  }

  async delete(agentId: string, conversationId: string): Promise<boolean> {
    const result = await this.prisma.conversation.deleteMany({
      where: { id: conversationId, agentId },
    });

    return result.count > 0;
  }

  async appendUserMessage(
    conversationId: string,
    content: string,
    autoTitle: string | null,
  ): Promise<ChatMessageRecord> {
    try {
      return await this.prisma.transaction(async (tx) => {
        const conversation = await tx.conversation.findUnique({
          where: { id: conversationId },
          select: { id: true, title: true },
        });

        if (!conversation) {
          throw new ConversationNotFoundError();
        }

        const message = await tx.chatMessage.create({
          data: {
            conversationId,
            role: 'USER',
            content,
            status: 'COMPLETE',
          },
        });

        await tx.conversation.update({
          where: { id: conversationId },
          data: {
            updatedAt: new Date(),
            ...(autoTitle && !conversation.title ? { title: autoTitle } : {}),
          },
        });

        return mapMessage(message);
      });
    } catch (error) {
      if (error instanceof ConversationNotFoundError) throw error;

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2025' || error.code === 'P2003')
      ) {
        throw new ConversationNotFoundError();
      }

      throw error;
    }
  }

  async createAssistantMessage(
    input: CreateAssistantMessageData,
  ): Promise<ChatMessageRecord> {
    try {
      return await this.prisma.transaction(async (tx) => {
        const message = await tx.chatMessage.create({
          data: {
            id: input.id,
            conversationId: input.conversationId,
            role: 'ASSISTANT',
            content: input.content,
            status: input.status,
            errorMessage: input.errorMessage,
            model: input.model,
          },
        });

        await tx.conversation.update({
          where: { id: input.conversationId },
          data: { updatedAt: new Date() },
        });

        return mapMessage(message);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2025' || error.code === 'P2003')
      ) {
        throw new ConversationNotFoundError();
      }

      throw error;
    }
  }
}
